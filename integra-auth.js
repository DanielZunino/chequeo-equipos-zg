/* Ingreso opcional con Google, Microsoft o enlace al correo - Integra Prevencion SpA.
   La clave de siempre sigue siendo la entrada principal; esto es una opcion extra.
   Cada ingreso queda registrado (correo verificado, metodo, sistema, fecha y hora) en la tabla "autenticaciones". */
(function () {
  var SB_URL = 'https://tutgzfmysbyhhttclgce.supabase.co';
  var SB_KEY = 'sb_publishable_UaugyU8lOm1CVTRSmAXKsQ_Ucb7YuNW';
  var GID = '429091481634-p7842hun8a740lqbnsnngkp7100bscq9.apps.googleusercontent.com';
  var CFG = null, sb = null, ses = null, pendiente = false, cargando = {};

  function cargar(src) {
    if (cargando[src]) return cargando[src];
    return (cargando[src] = new Promise(function (ok, mal) {
      var s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = mal; document.head.appendChild(s);
    }));
  }
  function cliente() {
    if (sb) return Promise.resolve(sb);
    return cargar('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2').then(function () {
      sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'integra-auth' } });
      return sb;
    });
  }
  function msg(t, ok) {
    var m = document.getElementById('ia-msg'); if (!m) return;
    m.textContent = t || ''; m.style.color = ok ? '#1b6e3c' : '#b3261e'; m.style.display = t ? 'block' : 'none';
  }
  function registrar(metodo, user, rut) {
    try {
      sb.from('autenticaciones').insert({ email: (user && user.email) || null, metodo: metodo, sistema: CFG.sistema, empresa: CFG.empresa, rut: rut || null, agente: (navigator.userAgent || '').slice(0, 180) }).then(function () {}, function () {});
    } catch (e) {}
  }
  function metodoDe(user) {
    var p = user && user.app_metadata && user.app_metadata.provider;
    return p === 'google' ? 'google' : p === 'azure' ? 'microsoft' : 'enlace al correo';
  }
  /* despues de verificar la cuenta: si ya esta vinculada a un RUT, entra; si no, pide RUT y clave una sola vez */
  function despuesDeVerificar(user) {
    return sb.from('vinculos').select('rut,clave').eq('sistema', CFG.grupo || CFG.sistema).maybeSingle().then(function (r) {
      var v = r && r.data;
      if (v && v.rut) {
        registrar(metodoDe(user), user, v.rut);
        msg('Cuenta verificada: ' + user.email + '. Entrando…', true);
        return Promise.resolve(CFG.alIngresar(v.rut, v.clave)).then(function (okk) {
          if (okk === false) {
            pendiente = true;
            msg('Su clave cambió. Escriba su RUT y su clave nueva una vez y su cuenta queda vinculada otra vez.', false);
          }
        });
      }
      pendiente = true;
      registrar(metodoDe(user), user, null);
      msg(CFG.sinVinculo || ('Cuenta verificada: ' + user.email + '. Ahora escriba su RUT y su clave una sola vez para vincular esta cuenta. Desde la próxima vez entra sin escribir nada.'), true);
    });
  }
  /* el sistema llama a esto cuando el ingreso con RUT y clave resulto bien */
  function vincular(rut, clave) {
    if (!pendiente || !sb) return;
    sb.auth.getUser().then(function (r) {
      var u = r && r.data && r.data.user; if (!u) return;
      sb.from('vinculos').upsert({ user_id: u.id, sistema: CFG.grupo || CFG.sistema, email: u.email, rut: rut, clave: clave }, { onConflict: 'user_id,sistema' }).then(function (x) {
        if (!x.error) { pendiente = false; registrar(metodoDe(u), u, rut); msg('Listo: su cuenta ' + u.email + ' quedó vinculada. La próxima vez entra con un toque.', true); }
      });
    });
  }
  function tocoGesto() { try { sessionStorage.setItem('ia_gesto', '1'); } catch (e) {} }
  function html() {
    var h = '<div id="ia-box" style="margin:14px 0 6px;text-align:center;font-family:inherit">' +
      '<div style="display:flex;align-items:center;gap:8px;color:#6b7280;font-size:13px;margin:6px 0"><span style="flex:1;border-top:1px solid #d5d9df"></span>o también<span style="flex:1;border-top:1px solid #d5d9df"></span></div>' +
      '<div style="font-size:13px;color:#4b5563;margin-bottom:8px">Si prefiere, entre con su cuenta, sin escribir clave.</div>' +
      '<div id="ia-g" style="display:flex;justify-content:center;min-height:44px"></div>';
    if (CFG.microsoft) h += '<button type="button" id="ia-ms" style="margin-top:8px;width:300px;max-width:100%;padding:11px;border:1px solid #8c8c8c;border-radius:999px;background:#fff;color:#1f1f1f;font-size:15px;font-weight:600;cursor:pointer">Entrar con Microsoft</button>';
    h += '<div style="margin-top:10px;font-size:13px;color:#4b5563">¿No tiene Google ni Microsoft, o olvidó su clave? Reciba un enlace en su correo:</div>' +
      '<div style="display:flex;gap:6px;justify-content:center;margin-top:6px;flex-wrap:wrap"><input id="ia-mail" type="email" inputmode="email" autocomplete="email" placeholder="su correo" style="flex:1;min-width:170px;max-width:220px;padding:10px;border:1px solid #c4c9d0;border-radius:8px;font-size:15px">' +
      '<button type="button" id="ia-env" style="padding:10px 14px;border:0;border-radius:8px;background:#1565C0;color:#fff;font-size:15px;font-weight:600;cursor:pointer">Enviar enlace</button></div>' +
      '<div id="ia-msg" style="display:none;margin-top:8px;font-size:14px;line-height:1.35"></div>' +
      '<div style="margin-top:8px;font-size:12px;color:#6b7280">Su clave de siempre sigue funcionando igual. Cambiarla es opcional.</div></div>';
    return h;
  }
  function montar(contenedor) {
    if (!contenedor || contenedor.querySelector('#ia-box')) return;
    var d = document.createElement('div'); d.innerHTML = html(); contenedor.appendChild(d.firstChild);
    cliente().then(function () {
      return cargar('https://accounts.google.com/gsi/client');
    }).then(function () {
      google.accounts.id.initialize({
        client_id: GID, callback: function (r) {
          msg('Verificando su cuenta…', true);
          sb.auth.signInWithIdToken({ provider: 'google', token: r.credential }).then(function (x) {
            if (x.error) { msg('No se pudo verificar la cuenta de Google. Intente de nuevo o use el enlace al correo.', false); return; }
            despuesDeVerificar(x.data.user);
          });
        }
      });
      var g = document.getElementById('ia-g'); if (g) google.accounts.id.renderButton(g, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'es', width: 300 });
    }).catch(function () { var g = document.getElementById('ia-g'); if (g) g.textContent = ''; });
    var env = document.getElementById('ia-env');
    if (env) env.onclick = function () {
      var m = (document.getElementById('ia-mail').value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) { msg('Escriba su correo completo, por ejemplo nombre@correo.cl.', false); return; }
      tocoGesto(); env.disabled = true; msg('Enviando…', true);
      sb.auth.signInWithOtp({ email: m, options: { emailRedirectTo: location.origin + location.pathname } }).then(function (x) {
        env.disabled = false;
        if (x.error) msg('No se pudo enviar el enlace. Espere un minuto e intente de nuevo.', false);
        else msg('Listo. Le enviamos un enlace a ' + m + '. Ábralo desde este mismo teléfono y entrará solo. Revise también la carpeta de spam.', true);
      });
    };
    var ms = document.getElementById('ia-ms');
    if (ms) ms.onclick = function () { tocoGesto(); sb.auth.signInWithOAuth({ provider: 'azure', options: { scopes: 'email', redirectTo: location.origin + location.pathname } }); };
  }
  /* al volver desde el enlace del correo o desde Microsoft */
  function alVolver() {
    cliente().then(function () {
      sb.auth.onAuthStateChange(function (ev, s) {
        var g = false; try { g = sessionStorage.getItem('ia_gesto') === '1'; } catch (e) {}
        if (ev === 'SIGNED_IN' && s && s.user && g) { try { sessionStorage.removeItem('ia_gesto'); } catch (e) {} setTimeout(function () { despuesDeVerificar(s.user); }, 50); }
      });
    });
  }
  window.IntegraAuth = {
    init: function (cfg) { CFG = cfg; alVolver(); },
    montar: montar,
    vincular: vincular,
    salir: function () { if (sb) sb.auth.signOut(); }
  };
})();
