/*
 N2 IOT direct ESP32 route patch.
 Paste the helper block below inside the existing Worker file (outside route()).
 Paste the route block inside route(), AFTER the existing /v1/device/heartbeat
 handler and BEFORE the final NOT_FOUND response.
 Requires migration N2-IOT-MIGRATION-0002.sql.
*/

// ===== HELPER BLOCK =====
async function getOwnedDevice(env, userId, deviceId) {
  return await env.DB.prepare(`
    SELECT d.id, d.house_id FROM devices d
    JOIN house_members hm ON hm.house_id=d.house_id
    WHERE d.id=? AND d.enabled=1 AND hm.user_id=?
    LIMIT 1
  `).bind(deviceId, userId).first();
}

function validRelayPayload(body) {
  return Number.isInteger(body.channel) && body.channel >= 0 && body.channel <= 3 &&
    (body.value === 0 || body.value === 1);
}

// ===== ROUTE BLOCK: insert inside route() before NOT_FOUND =====
/*
  // APK -> queue one relay command
  if (path === "/v1/device/commands" && method === "POST") {
    const user = await requireUser(request, env);
    if (!user) return json({ success:false, error:"UNAUTHORIZED" },401);
    const body = await readJson(request);
    const deviceId = String(body.deviceId || "");
    if (!validId(deviceId) || !validRelayPayload(body))
      return json({ success:false,error:"INVALID_COMMAND" },400);
    const device = await getOwnedDevice(env,user.id,deviceId);
    if (!device) return json({ success:false,error:"DEVICE_NOT_FOUND" },404);
    const id = uid("cmd"), t = now();
    await env.DB.prepare(`INSERT INTO device_commands
      (id,device_id,created_by,command_type,channel,value,status,created_at)
      VALUES (?,?,?,'relay_set',?,?,'queued',?)`)
      .bind(id,deviceId,user.id,body.channel,body.value,t).run();
    return json({success:true,commandId:id,status:"queued"},202);
  }

  // APK emergency all-off (single atomic command; ESP applies all channels OFF)
  if (path === "/v1/device/commands/all-off" && method === "POST") {
    const user = await requireUser(request,env);
    if (!user) return json({success:false,error:"UNAUTHORIZED"},401);
    const body = await readJson(request), deviceId=String(body.deviceId||"");
    if (!validId(deviceId)) return json({success:false,error:"INVALID_DEVICE_ID"},400);
    const device=await getOwnedDevice(env,user.id,deviceId);
    if (!device) return json({success:false,error:"DEVICE_NOT_FOUND"},404);
    const id=uid("cmd"),t=now();
    await env.DB.prepare(`INSERT INTO device_commands
      (id,device_id,created_by,command_type,status,created_at)
      VALUES (?,?,?,'all_off','queued',?)`).bind(id,deviceId,user.id,t).run();
    return json({success:true,commandId:id,status:"queued"},202);
  }

  // ESP32 -> claim next queued command. Only one command per poll.
  if (path === "/v1/device/commands/next" && method === "GET") {
    const device=await requireDevice(request,env);
    if (!device) return json({success:false,error:"DEVICE_UNAUTHORIZED"},401);
    const t=now();
    const cmd=await env.DB.prepare(`UPDATE device_commands SET status='delivered',delivered_at=?
      WHERE id=(SELECT id FROM device_commands WHERE device_id=? AND status='queued'
      ORDER BY created_at ASC LIMIT 1) AND status='queued' RETURNING id,command_type,channel,value`)
      .bind(t,device.id).first();
    return json({success:true,command:cmd||null,serverTime:t});
  }

  // ESP32 acknowledges execution result
  if (path === "/v1/device/commands/ack" && method === "POST") {
    const device=await requireDevice(request,env);
    if (!device) return json({success:false,error:"DEVICE_UNAUTHORIZED"},401);
    const body=await readJson(request), commandId=String(body.commandId||"");
    const status=body.success===true?"executed":"failed";
    if (!/^cmd_[A-Za-z0-9_-]{8,80}$/.test(commandId))
      return json({success:false,error:"INVALID_COMMAND_ID"},400);
    const result=await env.DB.prepare(`UPDATE device_commands SET status=?,completed_at=?,error_code=?
      WHERE id=? AND device_id=? AND status='delivered'`)
      .bind(status,now(),status==='failed'?String(body.error||'DEVICE_EXECUTION_FAILED').slice(0,80):null,commandId,device.id).run();
    if (!result.meta?.changes) return json({success:false,error:"COMMAND_NOT_PENDING"},409);
    return json({success:true,commandId,status});
  }

  // ESP32 -> publish physical state
  if (path === "/v1/device/state" && method === "POST") {
    const device=await requireDevice(request,env);
    if (!device) return json({success:false,error:"DEVICE_UNAUTHORIZED"},401);
    const body=await readJson(request), r=body.relays||{};
    const vals=[r["0"],r["1"],r["2"],r["3"]];
    if (vals.some(v=>v!==0&&v!==1)) return json({success:false,error:"INVALID_RELAY_STATE"},400);
    const tank=body.tank||{};
    const level=tank.level==null?null:Number(tank.level);
    const percent=tank.percent==null?null:Number(tank.percent);
    const rssi=body.wifiRssi==null?null:Number(body.wifiRssi);
    if ((level!==null&&!Number.isFinite(level))||(percent!==null&&(!Number.isFinite(percent)||percent<0||percent>100))||(rssi!==null&&!Number.isInteger(rssi)))
      return json({success:false,error:"INVALID_SENSOR_DATA"},400);
    const t=now();
    await env.DB.batch([
      env.DB.prepare(`UPDATE device_state SET online=1,relay_0=?,relay_1=?,relay_2=?,relay_3=?,tank_level=?,tank_percent=?,wifi_rssi=?,state_updated_at=?,updated_at=? WHERE device_id=?`)
        .bind(...vals,level,percent,rssi,t,t,device.id),
      env.DB.prepare(`UPDATE devices SET last_seen=? WHERE id=?`).bind(t,device.id)
    ]);
    return json({success:true,deviceId:device.id,timestamp:t});
  }

  // APK -> list devices belonging to one of the user's houses
  if (path === "/v1/devices" && method === "GET") {
    const user=await requireUser(request,env);
    if (!user) return json({success:false,error:"UNAUTHORIZED"},401);
    const rows=await env.DB.prepare(`SELECT d.id,d.device_name AS name,d.house_id,d.enabled,d.last_seen,
      s.online,s.relay_0,s.relay_1,s.relay_2,s.relay_3,s.tank_level,s.tank_percent,s.wifi_rssi,s.state_updated_at
      FROM devices d JOIN house_members hm ON hm.house_id=d.house_id
      LEFT JOIN device_state s ON s.device_id=d.id WHERE hm.user_id=? ORDER BY d.created_at ASC`)
      .bind(user.id).all();
    return json({success:true,devices:rows.results||[]});
  }
*/
