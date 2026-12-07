// Google reviews for the home page. Runs on Vercel; the API key never reaches the browser.
// Env vars (Vercel > Settings > Environment Variables):
//   GOOGLE_PLACES_KEY  required  – key restricted to "Places API (New)"
//   GOOGLE_PLACE_ID    optional  – if missing, the place is found by name (GOOGLE_PLACE_QUERY)
// The response is cached on Vercel's CDN for a day, so Google is called ~once a day.

const QUERY = process.env.GOOGLE_PLACE_QUERY || "Brackish Freediving";

module.exports = async (req, res) => {
  // Only the plain URL is answered, so every visitor shares the one cached copy and
  // nobody can force extra Google calls with ?random=… or other methods.
  if (req.method !== "GET" || (req.url || "").includes("?")) return send(res, 400, { ok: false, reason: "bad request" }, 86400);
  const key = process.env.GOOGLE_PLACES_KEY;
  if (!key) return send(res, 200, { ok: false, reason: "not set up" }, 300);
  try {
    let id = process.env.GOOGLE_PLACE_ID;
    if (!id) {
      const s = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id" },
        // Biased to the pin on his Google Maps listing (Brackish Freediving, Mandaluyong/Pasig area)
        body: JSON.stringify({ textQuery: QUERY, maxResultCount: 1,
          locationBias: { circle: { center: { latitude: 14.5689524, longitude: 121.0491478 }, radius: 1000 } } })
      }).then(r => r.json());
      id = s.places && s.places[0] && s.places[0].id;
      if (!id) return send(res, 200, { ok: false, reason: "place not found" }, 3600);
    }
    const p = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=en`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "displayName,rating,userRatingCount,googleMapsUri,reviews" }
    }).then(r => r.json());
    if (p.error) return send(res, 200, { ok: false, reason: p.error.status || "google error" }, 600);
    const reviews = (p.reviews || []).filter(r => r.text && r.text.text).map(r => ({
      name: r.authorAttribution && r.authorAttribution.displayName || "Google user",
      url: r.authorAttribution && r.authorAttribution.uri || "",
      photo: r.authorAttribution && r.authorAttribution.photoUri || "",
      rating: r.rating || 0,
      text: r.text.text,
      when: r.relativePublishTimeDescription || "",
      link: r.googleMapsUri || ""
    }));
    send(res, 200, {
      ok: true, placeId: id, name: p.displayName && p.displayName.text,
      rating: p.rating || 0, count: p.userRatingCount || 0, url: p.googleMapsUri || "", reviews
    }, 86400);
  } catch (e) {
    send(res, 200, { ok: false, reason: "fetch failed" }, 300);
  }
};

function send(res, code, body, maxAge) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", `public, s-maxage=${maxAge}, stale-while-revalidate=604800`);
  res.status(code).send(JSON.stringify(body));
}
