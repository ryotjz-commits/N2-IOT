package com.n2iot.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    // Configure these for your Cloudflare Worker test deployment.
    private static final String CLOUD_BASE_URL = "https://YOUR-WORKER.workers.dev";
    private static final String DEVICE_ID = "n2iot-esp-001";
    private static final String API_TOKEN = "REPLACE_WITH_LONG_RANDOM_TOKEN";
    private final boolean[] relays = new boolean[]{false,false,false,false};
    private TextView status;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(28, 32, 28, 24);
        root.setBackgroundColor(0xFFF1F6FC);

        TextView title = new TextView(this);
        title.setText("N2 IOT  •  SMART HOME");
        title.setTextSize(24); title.setTextColor(0xFF123B70);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        status = new TextView(this);
        status.setText("Status: belum diperbarui");
        status.setTextSize(14); status.setPadding(4,24,4,20);
        root.addView(status);

        Button refresh = new Button(this);
        refresh.setText("Refresh Status");
        refresh.setOnClickListener(v -> refreshState());
        root.addView(refresh);

        for (int i=0;i<4;i++) {
            final int ch=i;
            Button b = new Button(this);
            b.setText("Relay " + (i+1) + " : OFF");
            b.setOnClickListener(v -> {
                relays[ch] = !relays[ch];
                b.setText("Relay " + (ch+1) + " : " + (relays[ch] ? "ON" : "OFF"));
                sendCommands();
            });
            root.addView(b);
        }

        Button allOff = new Button(this);
        allOff.setText("MATIKAN SEMUA");
        allOff.setOnClickListener(v -> new AlertDialog.Builder(this)
            .setTitle("Konfirmasi Darurat")
            .setMessage("Yakin ingin mematikan SEMUA perangkat?")
            .setNegativeButton("Batal", (d,w)->d.dismiss())
            .setPositiveButton("Ya, Matikan Semua", (d,w)->{
                for(int i=0;i<4;i++) relays[i]=false;
                sendCommands();
                Toast.makeText(this,"Perintah Matikan Semua dikirim",Toast.LENGTH_SHORT).show();
            }).show());
        root.addView(allOff);
        setContentView(root);
    }

    private void request(String method, JSONObject body, java.util.function.Consumer<String> done) {
        new Thread(() -> {
            HttpURLConnection c = null;
            String result = "";
            try {
                URL u = new URL(CLOUD_BASE_URL + "/api/device/" + DEVICE_ID +
                    (method.equals("GET") ? "/state" : "/command"));
                c = (HttpURLConnection)u.openConnection();
                c.setRequestMethod(method); c.setConnectTimeout(5000); c.setReadTimeout(5000);
                c.setRequestProperty("Authorization","Bearer " + API_TOKEN);
                c.setRequestProperty("Content-Type","application/json");
                if(body != null) {
                    c.setDoOutput(true);
                    try(OutputStream os=c.getOutputStream()){ os.write(body.toString().getBytes("UTF-8")); }
                }
                InputStream is = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[1024]; int n;
                while((n=is.read(buf))>0) out.write(buf,0,n);
                result = out.toString("UTF-8");
            } catch(Exception e) { result = "ERROR: " + e.getMessage(); }
            finally { if(c!=null)c.disconnect(); }
            final String r=result;
            runOnUiThread(() -> done.accept(r));
        }).start();
    }

    private void sendCommands() {
        try {
            JSONObject body = new JSONObject();
            JSONArray a = new JSONArray();
            for(boolean b:relays) a.put(b);
            body.put("relays",a);
            request("POST",body,r->status.setText("Kirim perintah: " + r));
        } catch(Exception e) { status.setText(e.getMessage()); }
    }

    private void refreshState() {
        request("GET",null,r->status.setText("Cloud state: " + r));
    }
}
