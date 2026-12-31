// =========================================================================
// CÓDICE STUDIO — Cliente Supabase para navegador (solo claves públicas)
// Reemplaza SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY por los de tu proyecto
// (Settings -> API Keys). NUNCA pongas la Secret key aquí.
// =========================================================================
window.CODICE_SUPABASE_CONFIG = {
  SUPABASE_URL: "https://nutmmdtpssotdzbdwydd.supabase.co
",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_XzQIOzSOf4chROxoMnbZEw_dcFRQ-AM
"
};

let _sb = null;
function getSupabase() {
  if (_sb) return _sb;
  if (!window.supabase || !window.supabase.createClient) {
    console.warn("Carga primero @supabase/supabase-js desde CDN.");
    return null;
  }
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = window.CODICE_SUPABASE_CONFIG;
  if (!SUPABASE_URL || SUPABASE_URL.includes("TU-REFERENCIA")) return null;
  _sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return _sb;
}

window.CodiceDB = {
  // Leer catálogo, promos y reseñas públicas
  async loadStore() {
    const sb = getSupabase();
    if (!sb) return null;
    const [prods, promos, reviews] = await Promise.all([
      sb.from("products").select("*").eq("active", true).order("id"),
      sb.from("promos").select("*").limit(1).maybeSingle(),
      sb.from("reviews").select("*").order("created_at", { ascending: false }),
    ]);
    return {
      products: prods.data || [],
      promo: promos.data || null,
      reviews: reviews.data || [],
    };
  },

  // Validar un código de descuento de redes sociales
  async validatePromoCode(code) {
    const sb = getSupabase();
    if (!sb || !code) return null;
    const { data } = await sb
      .from("promo_codes")
      .select("code, percent, expires_at")
      .eq("code", code.trim().toUpperCase())
      .eq("active", true)
      .maybeSingle();
    if (!data) return null;
    if (data.expires_at && new Date(data.expires_at) < new Date()) return null;
    return data;
  },

  // Autenticación
  async signUp(email, password, fullName) {
    const sb = getSupabase();
    return sb.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
  },
  async signIn(email, password) {
    const sb = getSupabase();
    return sb.auth.signInWithPassword({ email, password });
  },
  async signOut() {
    const sb = getSupabase();
    return sb.auth.signOut();
  },
  async getCurrentProfile() {
    const sb = getSupabase();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return null;
    const { data: profile } = await sb.from("profiles").select("*").eq("id", user.id).single();
    return { user, profile };
  },

  // Mi biblioteca (compras verificadas del usuario)
  async getMyOrders() {
    const sb = getSupabase();
    if (!sb) return [];
    const { data } = await sb
      .from("orders")
      .select("*, products(title_es, title_en, format, version, download_url)")
      .order("created_at", { ascending: false });
    return data || [];
  },

  // Publicar reseña (RLS valida automáticamente que haya compra real)
  async postReview({ productId, authorName, rating, comment }) {
    const sb = getSupabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return { error: { message: "Inicia sesión para publicar tu reseña." } };
    return sb.from("reviews").insert({
      user_id: user.id,
      product_id: productId,
      author_name: authorName,
      rating,
      comment,
    });
  },

  // Guardar carrito abandonado (solo con email del cliente)
  async syncAbandonedCart({ email, lang, items }) {
    const sb = getSupabase();
    if (!sb || !email || !items || items.length === 0) return null;
    const { data: { user } } = await sb.auth.getUser();
    return sb.from("abandoned_carts").insert({
      user_id: user?.id || null,
      email: email.toLowerCase(),
      lang: lang || "es",
      items,
      updated_at: new Date().toISOString(),
    });
  },

  // Funciones exclusivas de Admin (RLS bloquea cualquier usuario no-admin)
  async adminUpdateProduct(id, updates) {
    const sb = getSupabase();
    return sb.from("products").update({ ...updates, updated_at: new Date().toISOString() }).eq("id", id);
  },
  async adminSavePromo(promo) {
    const sb = getSupabase();
    return sb.from("promos").update({ ...promo, updated_at: new Date().toISOString() }).eq("id", 1);
  },
  async adminUpsertPromoCode(code, percent, active = true) {
    const sb = getSupabase();
    return sb.from("promo_codes").upsert({ code: code.toUpperCase(), percent, active });
  },
};
