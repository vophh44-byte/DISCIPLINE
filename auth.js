(() => {
  const SUPABASE_URL = "https://xzhovivtiprfdfehrvfj.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_HFtdt1VpXYIOxJ2HNBchpg_5KS_kgY3";
  const style = document.createElement("style");
  style.textContent = `
    #cd-auth-gate{min-height:100vh;display:grid;place-items:center;padding:24px;background:#f3f5f8;font-family:"DM Sans",sans-serif;color:#152238}
    .cd-auth-card{width:min(440px,100%);background:#fff;border:1px solid #e4e8ef;border-radius:22px;padding:32px;box-shadow:0 20px 60px #14233b12}
    .cd-auth-brand{font:800 24px Manrope,sans-serif;letter-spacing:.04em;color:#152238}.cd-auth-brand span{color:#c79b45}
    .cd-auth-sub{color:#718096;margin:8px 0 24px;line-height:1.55;font-size:14px}
    .cd-auth-card label{display:block;font-size:13px;font-weight:700;margin:14px 0 6px}
    .cd-auth-card input{width:100%;padding:12px 13px;border:1px solid #dce2eb;border-radius:10px;font:inherit;box-sizing:border-box}
    .cd-auth-actions{display:flex;gap:10px;margin-top:20px}.cd-auth-actions button{flex:1;border:0;border-radius:10px;padding:12px;font-weight:700;cursor:pointer}
    #cd-login{background:#14243b;color:white}#cd-signup{background:#f2eadb;color:#604a22}
    #cd-auth-message{font-size:13px;line-height:1.5;margin-top:14px;color:#526174;min-height:20px}
    #cd-auth-note{font-size:12px;color:#7b8797;margin-top:18px;border-top:1px solid #edf0f4;padding-top:14px}
    #cd-preview-warning{background:#fff4d9;color:#72551d;border:1px solid #ecd9a9;padding:10px 14px;border-radius:10px;margin:12px 0;font-size:13px}
    .role-switch{display:none!important}
  `;
  document.head.appendChild(style);
  const gate = document.createElement("section");
  gate.id = "cd-auth-gate";
  gate.innerHTML = `
    <div class="cd-auth-card">
      <div class="cd-auth-brand">C<span>.</span>D &nbsp; CAR DISCIPLINE</div>
      <p class="cd-auth-sub">Sign in to the Car Discipline Championship portal.</p>
      <form id="cd-auth-form">
        <label for="cd-email">Email address</label><input id="cd-email" type="email" autocomplete="email" required placeholder="name@example.com">
        <label for="cd-password">Password</label><input id="cd-password" type="password" autocomplete="current-password" minlength="8" required placeholder="At least 8 characters">
        <div class="cd-auth-actions"><button id="cd-login" type="submit">Sign in</button><button id="cd-signup" type="button">Create parent account</button></div>
      </form>
      <div id="cd-auth-message" role="status"></div>
      <div id="cd-auth-note">Parent self-registration is enabled. Driver accounts and administrator access must be assigned by the institute. Do not share your password.</div>
    </div>`;
  document.body.prepend(gate);
  const app = document.querySelector(".app");
  if (app) app.hidden = true;
  const message = text => { document.querySelector("#cd-auth-message").textContent = text; };
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.cdSupabase = supabase;\n  const showApp = async session => {
    if (!session) {
      gate.hidden = false;
      document.querySelector("#cd-auth-form").hidden = false;
      document.querySelector("#cd-signup").hidden = false;
      document.querySelector("#cd-auth-signout")?.remove();
      document.querySelector(".cd-auth-sub").textContent = "Sign in to the Car Discipline Championship portal.";
      if (app) app.hidden = true;
      document.querySelector("#cd-live-portal")?.setAttribute("hidden","");
      return;
    }
    const { data, error } = await supabase.from("profiles").select("full_name,role,is_active").eq("id", session.user.id).maybeSingle();
    if (error || !data || !data.is_active) {
      await supabase.auth.signOut();
      message(error ? "Could not load your profile. Please try again." : "Your account is awaiting institute activation. Please contact the institute.");
      return;
    }
    if (!window.CDLivePortal) { message("Live portal module could not be loaded. Refresh and try again."); return; }
    document.querySelector("#cd-auth-form").hidden = true;
    document.querySelector("#cd-signup").hidden = true;
    document.querySelector(".cd-auth-sub").textContent = "Signed in securely. Loading your role-based portal…";
    await window.CDLivePortal.load(data, session.user);
  };
  document.querySelector("#cd-auth-form").hidden = true;
    document.querySelector("#cd-signup").hidden = true;
    document.querySelector("#cd-auth-note").textContent = "Authentication is connected. The next development step is connecting the live student, conduct, fee and results data. The preview dashboard remains locked so demo records are not mistaken for real institute records.";
    message("Account authenticated successfully. Your live portal will open after database synchronization is completed.");
    if (!document.querySelector("#cd-auth-signout")) {
      const out = document.createElement("button");
      out.id = "cd-auth-signout";
      out.type = "button";
      out.textContent = "Sign out";
      out.style.cssText = "margin-top:16px;background:#14243b;color:white;border:0;border-radius:10px;padding:11px 18px;font-weight:700;cursor:pointer";
      out.addEventListener("click", async () => { await supabase.auth.signOut(); location.reload(); });
      document.querySelector(".cd-auth-card").appendChild(out);
    }
  };
  document.querySelector("#cd-auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    const email = document.querySelector("#cd-email").value.trim();
    const password = document.querySelector("#cd-password").value;
    message("Signing in…");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { message(error.message); return; }
    await showApp(data.session);
  });
  document.querySelector("#cd-signup").addEventListener("click", async () => {
    const email = document.querySelector("#cd-email").value.trim();
    const password = document.querySelector("#cd-password").value;
    if (!email || password.length < 8) { message("Enter a valid email and a password with at least 8 characters."); return; }
    message("Creating your parent account…");
    const { data, error } = await supabase.auth.signUp({
      email, password, options: { data: { full_name: email.split("@")[0] } }
    });
    if (error) { message(error.message); return; }
    if (!data.session) { message("Account created. Check your email to confirm it, then sign in. The institute must link your children before family records appear."); return; }
    message("Account created. Your profile is awaiting institute approval and child linking.");
    await showApp(data.session);
  });
  supabase.auth.getSession().then(({ data }) => showApp(data.session));
  supabase.auth.onAuthStateChange((_event, session) => { if (!session) showApp(null); });
})();