const sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
const $ = id => document.getElementById(id);
const emailDe = pseudo => pseudo.trim().toLowerCase() + "@lesmecano.example.com";
const retour = location.origin + location.pathname;
let moi = null, pistes = [];

function dire(texte) {
  $("msg").textContent = texte; $("msg").hidden = false;
  clearTimeout(dire.t); dire.t = setTimeout(() => $("msg").hidden = true, 6000);
}
function verifier({ data, error }) { if (error) throw error; return data; }

// Exécute une action, bloque le bouton pendant ce temps et affiche les erreurs
async function agir(bouton, fn) {
  if (bouton) bouton.disabled = true;
  try { await fn(); } catch (e) { dire("Erreur : " + e.message); }
  if (bouton) bouton.disabled = false;
}
function surEnvoi(id, fn) {
  $(id).onsubmit = e => {
    e.preventDefault();
    agir(e.submitter, () => fn(e.target.elements, e.target));
  };
}
function bouton(texte, fn, classe) {
  const b = document.createElement("button");
  b.textContent = texte; b.className = classe || "";
  b.onclick = () => agir(b, fn);
  return b;
}
function ligne(titre, detail, ...boutons) {
  const li = document.createElement("li"), span = document.createElement("span"), small = document.createElement("small");
  span.textContent = titre; small.textContent = detail;
  span.append(small); li.append(span, ...boutons);
  return li;
}

async function demarrer() {
  const { data: { session } } = await sb.auth.getSession();
  $("login").hidden = !!session;
  $("app").hidden = !session;
  if (!session) return;

  verifier(await sb.rpc("sync_discord"));
  moi = verifier(await sb.from("profiles").select("*").eq("id", session.user.id).single());
  $("who").textContent = moi.pseudo + (moi.discord_name ? " · Discord : " + moi.discord_name : "");
  $("link").textContent = moi.discord_name ? "Délier Discord" : "Relier mon Discord";
  $("admin").hidden = !moi.is_admin;
  await chargerPistes();
  if (moi.is_admin) await chargerComptes();
}

async function chargerPistes() {
  pistes = verifier(await sb.from("tracks").select("*, profiles(pseudo)").order("created_at", { ascending: false }));
  afficherPistes();
}
function afficherPistes() {
  const liste = pistes.filter(p => !$("mine").checked || p.user_id === moi.id);
  $("tracks").replaceChildren(...liste.map(p => {
    const boutons = [bouton("▶ Écouter", () => jouer(p))];
    if (p.user_id === moi.id || moi.is_admin) boutons.push(bouton("Supprimer", async () => {
      if (!confirm("Supprimer « " + p.title + " » ?")) return;
      verifier(await sb.storage.from("musiques").remove([p.path]));
      verifier(await sb.from("tracks").delete().eq("id", p.id));
      await chargerPistes();
    }, "ghost"));
    return ligne(p.title, "ajoutée par " + p.profiles.pseudo, ...boutons);
  }));
  if (!liste.length) $("tracks").replaceChildren(ligne("Aucune musique pour l'instant", "Ajoute la première !"));
}
async function jouer(p) {
  const { signedUrl } = verifier(await sb.storage.from("musiques").createSignedUrl(p.path, 3600));
  $("player").hidden = false;
  $("now").textContent = p.title;
  $("audio").src = signedUrl;
  await $("audio").play();
}

async function admin(body) {
  const { data, error } = await sb.functions.invoke("admin-users", { body });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(detail?.error || error.message);
  }
  return data;
}
async function chargerComptes() {
  const comptes = verifier(await sb.from("profiles").select("*").order("pseudo"));
  $("users").replaceChildren(...comptes.map(c => {
    const boutons = c.id === moi.id ? [] : [
      bouton("Nouveau mot de passe", async () => {
        const password = prompt("Nouveau mot de passe pour " + c.pseudo + " (8 caractères min.)");
        if (!password) return;
        await admin({ action: "password", id: c.id, password });
        dire("Mot de passe changé");
      }),
      bouton("Supprimer", async () => {
        if (!confirm("Supprimer le compte " + c.pseudo + " et toutes ses musiques ?")) return;
        await admin({ action: "delete", id: c.id });
        await chargerPistes(); await chargerComptes();
      }, "ghost")
    ];
    return ligne(c.pseudo + (c.is_admin ? " (admin)" : ""), c.discord_name ? "Discord : " + c.discord_name : "Discord non relié", ...boutons);
  }));
}

surEnvoi("loginForm", async f => {
  const { error } = await sb.auth.signInWithPassword({ email: emailDe(f.pseudo.value), password: f.password.value });
  if (error) throw new Error("connexion refusée (" + error.message + ")");
  await demarrer();
});
surEnvoi("upload", async (f, form) => {
  const fichier = f.file.files[0];
  if (fichier.size > 50 * 1024 * 1024) throw new Error("fichier trop gros (50 Mo max)");
  const path = moi.id + "/" + crypto.randomUUID() + "." + fichier.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
  dire("Envoi en cours…");
  verifier(await sb.storage.from("musiques").upload(path, fichier, { contentType: fichier.type }));
  const { error } = await sb.from("tracks").insert({ title: f.title.value.trim(), path, user_id: moi.id });
  if (error) { await sb.storage.from("musiques").remove([path]); throw error; }
  form.reset(); dire("Musique ajoutée");
  await chargerPistes();
});
surEnvoi("pwd", async (f, form) => {
  verifier(await sb.auth.updateUser({ password: f.password.value }));
  form.reset(); dire("Mot de passe changé");
});
surEnvoi("newUser", async (f, form) => {
  await admin({ action: "create", pseudo: f.pseudo.value.trim(), password: f.password.value });
  form.reset(); dire("Compte créé");
  await chargerComptes();
});

$("mine").onchange = afficherPistes;
$("logout").onclick = async () => { await sb.auth.signOut(); location.reload(); };
$("discordLogin").onclick = e => agir(e.target, async () =>
  verifier(await sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: retour } })));
$("link").onclick = e => agir(e.target, async () => {
  if (!moi.discord_name) {
    verifier(await sb.auth.linkIdentity({ provider: "discord", options: { redirectTo: retour } }));
  } else {
    const { identities } = verifier(await sb.auth.getUserIdentities());
    verifier(await sb.auth.unlinkIdentity(identities.find(i => i.provider === "discord")));
    await demarrer();
  }
});

// Erreurs renvoyées par Discord dans l'adresse
const erreur = new URLSearchParams(location.hash.slice(1) || location.search).get("error_description");
if (erreur) dire("Discord : " + erreur);
agir(null, demarrer);
