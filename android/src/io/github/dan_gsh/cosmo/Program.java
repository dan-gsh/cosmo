package io.github.dan_gsh.cosmo;

import android.net.ConnectivityManager;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayDeque;
import java.util.Map;
import java.util.TimeZone;
import java.util.function.Consumer;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONException;
import org.json.JSONObject;

/** Cosmo's program (server/), run by Node in a process of its own. The two talk in lines of JSON: see android/program.mjs. */
class Program {
  static final String TAG = "Cosmo";
  private final Cosmo app;
  private final Handler main = new Handler(Looper.getMainLooper());
  /** Whoever has this may talk to the program. Other apps on the phone reach its address too. */
  final String key = secret();
  private boolean running;
  private OutputStream in;
  private Consumer<JSONObject> window;
  /** What it said last, in case it can't go on, and when it ended. */
  private final ArrayDeque<String> said = new ArrayDeque<>();
  private final ArrayDeque<Long> ends = new ArrayDeque<>();
  /** Where the screens are, once it runs; what went wrong if it can't; and what its clock shows. */
  String url;
  JSONObject trouble, face;

  Program(Cosmo app) { this.app = app; }

  /** Who hears what the program says, on the main thread. */
  void tell(Consumer<JSONObject> window) { this.window = window; }

  File data() { return new File(app.getFilesDir(), "data"); }

  /** `without` is what to do if the data file is gone: "copy" goes on from the newest copy, "new" begins with nothing. */
  void run(String without) {
    if (running) return;
    running = true; trouble = null;
    new Thread(() -> { try { begin(without); } catch (Exception e) { Log.e(TAG, "Could not begin", e); note(String.valueOf(e)); failed("Cosmo’s program could not be started (" + e.getMessage() + ")."); } }, "program").start();
  }

  private void begin(String without) throws Exception {
    File code = unpack(), libs = new File(app.getApplicationInfo().nativeLibraryDir), temp = new File(app.getCacheDir(), "tmp");
    temp.mkdirs();
    ProcessBuilder b = new ProcessBuilder(new File(libs, "libnode.so").getPath(), "--disable-warning=ExperimentalWarning", "--use-bundled-ca", new File(code, "android/program.mjs").getPath());
    Map<String, String> env = b.environment();
    env.put("LD_LIBRARY_PATH", libs.getPath()); env.put("HOME", app.getFilesDir().getPath()); env.put("TMPDIR", temp.getPath()); env.put("OPENSSL_CONF", "/dev/null");
    env.put("TZ", TimeZone.getDefault().getID()); // Node can't ask Android where it is
    b.directory(code);
    Process p = b.start(); in = p.getOutputStream();
    new Thread(() -> { try (BufferedReader r = lines(p.getErrorStream())) { for (String l; (l = r.readLine()) != null; ) { Log.w(TAG, l); note(l); } } catch (IOException e) { /* it is over */ } }, "program-log").start();
    restart(without);
    try (BufferedReader r = lines(p.getInputStream())) { for (String l; (l = r.readLine()) != null; ) heard(new JSONObject(l)); }
    int how = p.waitFor();
    Log.w(TAG, "The program ended: " + how); note("ended: " + how);
    main.post(() -> {
      running = false; url = null; in = null;
      if (trouble != null) return;
      ends.addLast(SystemClock.elapsedRealtime()); while (ends.getFirst() < SystemClock.elapsedRealtime() - 60_000) ends.removeFirst();
      if (ends.size() > 3) { ends.clear(); failed("Cosmo’s program stopped several times in a row (" + how + ")."); } else run(null); // the page waits, and goes on by itself
    });
  }

  /** Tells it where everything is. It may hear this again, after a data file that was missing. */
  void restart(String without) throws JSONException {
    File copies = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), app.getString(R.string.name) + " backups");
    JSONObject start = new JSONObject().put("data", data().getPath()).put("copies", copies.getPath()).put("bank", new File(data(), "questions.db").getPath()).put("port", 4747).put("key", key).put("phone", true).put("counted", !app.getResources().getBoolean(R.bool.trial));
    if (without != null) start.put("without", without);
    send(new JSONObject().put("start", start));
  }

  private static BufferedReader lines(InputStream in) { return new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8)); }

  private void heard(JSONObject m) {
    main.post(() -> {
      if (m.has("ready")) url = m.optString("ready");
      if (m.has("failed") || m.has("missing")) trouble = m;
      if (m.has("clock")) { face = m.optJSONObject("clock"); Face.show(app, face); }
      if (m.has("metered")) answer(m, app.getSystemService(ConnectivityManager.class).isActiveNetworkMetered());
      if (window != null) window.accept(m);
    });
  }
  private void failed(String why) { main.post(() -> running = false); heard(Cosmo.message("failed", why)); }

  void send(JSONObject m) {
    OutputStream to = in;
    if (to == null) return;
    try { synchronized (to) { to.write((m + "\n").getBytes(StandardCharsets.UTF_8)); to.flush(); } } catch (IOException e) { Log.w(TAG, "It doesn't listen: " + e.getMessage()); }
  }
  /** The answer to something it asked. */
  void answer(JSONObject asked, Object value) { try { send(new JSONObject().put("n", asked.getInt("n")).put("answer", value == null ? JSONObject.NULL : value)); } catch (JSONException e) { Log.w(TAG, e); } }
  /** A button of the clock was pressed, or its time is up: null. */
  void clock(String action, long id) { try { send(new JSONObject().put("clock", action == null ? new JSONObject() : new JSONObject().put("action", action).put("id", id))); } catch (JSONException e) { Log.w(TAG, e); } }

  private void note(String line) { synchronized (said) { said.addLast(line); while (said.size() > 60) said.removeFirst(); } }
  /** What somebody can send if Cosmo doesn't go on: which phone, what the program said, and the end of its log. None of it is what they entered. */
  String details() {
    StringBuilder s = new StringBuilder("Cosmo ").append(app.getString(R.string.build)).append(", Android ").append(android.os.Build.VERSION.RELEASE).append(", ").append(android.os.Build.MANUFACTURER).append(' ').append(android.os.Build.MODEL).append(", ").append(String.join(" ", android.os.Build.SUPPORTED_ABIS)).append("\n\n");
    synchronized (said) { for (String l : said) s.append(l).append('\n'); }
    try (RandomAccessFile f = new RandomAccessFile(new File(data(), "cosmo.log"), "r")) { byte[] end = new byte[(int) Math.min(6000, f.length())]; f.seek(f.length() - end.length); f.readFully(end); s.append("\ncosmo.log\n").append(new String(end, StandardCharsets.UTF_8)); } catch (IOException e) { /* there is none yet */ }
    return s.toString();
  }

  /** The program's files have to lie on the phone as files. They are put there once for each version. */
  private File unpack() throws IOException {
    File all = new File(app.getFilesDir(), "program"), dir = new File(all, app.getString(R.string.build)), fresh = new File(all, "fresh");
    if (dir.isDirectory()) return dir;
    delete(all);
    byte[] part = new byte[1 << 16];
    try (ZipInputStream zip = new ZipInputStream(app.getAssets().open("program.zip"))) {
      for (ZipEntry e; (e = zip.getNextEntry()) != null; ) {
        File f = new File(fresh, e.getName());
        if (!f.getCanonicalPath().startsWith(fresh.getCanonicalPath())) throw new IOException(e.getName());
        if (e.isDirectory()) { f.mkdirs(); continue; }
        f.getParentFile().mkdirs();
        try (FileOutputStream out = new FileOutputStream(f)) { for (int n; (n = zip.read(part)) > 0; ) out.write(part, 0, n); }
      }
    }
    if (!fresh.renameTo(dir)) throw new IOException("its files could not be unpacked");
    return dir;
  }
  static void delete(File f) { File[] in = f.listFiles(); if (in != null) for (File x : in) delete(x); f.delete(); }

  private static String secret() { byte[] b = new byte[24]; new SecureRandom().nextBytes(b); StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }
}
