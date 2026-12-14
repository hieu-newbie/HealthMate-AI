export async function GET() {
  const model = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
  return Response.json(
    {
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
      model
    },
    {
      headers: {
        'Cache-Control': 'no-store'
      }
    }
  );
}
