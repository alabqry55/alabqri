const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  }
});

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
  if (!env.DB) return json({ available: false, code: "D1_NOT_CONFIGURED", books: [], categories: [] }, 503);
  try {
    const categories = await env.DB.prepare(
      "SELECT id,name,sort_order FROM library_book_categories WHERE active=1 ORDER BY sort_order,id"
    ).all();
    const books = await env.DB.prepare(
      "SELECT b.id,b.title,b.author,b.publisher,b.description,b.category_id,c.name AS category_name,b.publication_year,b.page_count,b.language,b.access_level,b.updated_at," +
      "MAX(CASE WHEN f.kind='cover' THEN 1 ELSE 0 END) AS has_cover," +
      "MAX(CASE WHEN f.kind='pdf' THEN 1 ELSE 0 END) AS has_pdf " +
      "FROM library_books b JOIN library_book_categories c ON c.id=b.category_id LEFT JOIN library_book_files f ON f.book_id=b.id " +
      "WHERE b.status='published' AND b.access_level='public' AND b.rights_status IN ('authorized','public_domain') " +
      "GROUP BY b.id ORDER BY b.updated_at DESC,b.title COLLATE NOCASE"
    ).all();
    return json({
      available: true,
      categories: categories.results || [],
      books: (books.results || []).map(book => ({
        ...book,
        cover_url: book.has_cover ? "/api/library/books/" + encodeURIComponent(book.id) + "/file?kind=cover" : null,
        pdf_url: book.has_pdf ? "/api/library/books/" + encodeURIComponent(book.id) + "/file?kind=pdf" : null
      }))
    });
  } catch (error) {
    console.error("[library-books] list failed", error);
    return json({ available: false, code: "BOOKS_SCHEMA_NOT_READY", books: [], categories: [] }, 503);
  }
}
