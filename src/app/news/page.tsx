import type { Metadata } from "next";
import Link from "next/link";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { getAdminSql } from "@/lib/admin-db";
import { ensureCorporateSchema } from "@/lib/corporate-db";
import { CorporateShell } from "@/components/corporate/CorporateShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "News & Announcements | FissoFish",
  description: "Published platform updates, city milestones, and official FissoFish announcements.",
  alternates: { canonical: `${LIVE_SITE_URL}/news` },
};

export default async function NewsPage() {
  let posts: Array<{ id: string; slug: string; title: string; summary: string; content: string; author_name: string; published_at: string | null }> = [];
  try {
    await ensureCorporateSchema();
    const sql = getAdminSql();
    const rows = await sql`
      SELECT id, slug, title, summary, content, author_name, published_at::text
      FROM corporate_news_posts
      WHERE status = 'published'
      ORDER BY published_at DESC NULLS LAST, created_at DESC
      LIMIT 30
    `;
    posts = rows as typeof posts;
  } catch {
    posts = [];
  }

  return (
    <CorporateShell activePath="/news">
      <section className="space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#205651]">Company News</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold">Updates &amp; Official Announcements</h1>
        <p className="text-sm text-[#2E4649] max-w-2xl">
          Drafts remain private. Only verified, administrator-published platform updates appear here.
        </p>
      </section>

      {posts.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 ring-1 ring-[#DCE3DD] space-y-3 text-center">
          <p className="font-display text-lg font-extrabold">No published press announcements yet.</p>
          <p className="text-xs sm:text-sm text-[#2E4649]">
            Official launch announcements and city rollout updates will appear here once published.
          </p>
          <Link href="/" className="inline-flex min-h-[42px] items-center rounded-2xl bg-[#205651] px-5 text-xs font-extrabold text-white">
            Explore Live Marketplace
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {posts.map((post) => (
            <article key={post.id} className="rounded-3xl bg-white p-6 ring-1 ring-[#DCE3DD] space-y-2.5">
              <p className="text-[11px] font-bold text-[#205651]">
                {post.published_at ? new Date(post.published_at).toLocaleDateString("en-IN") : "Published"} • {post.author_name}
              </p>
              <h2 className="font-display text-xl font-extrabold">{post.title}</h2>
              <p className="text-xs sm:text-sm font-semibold text-[#2E4649]">{post.summary}</p>
              <p className="text-xs text-[#2E4649]/90 whitespace-pre-line leading-relaxed pt-1">{post.content}</p>
            </article>
          ))}
        </div>
      )}
    </CorporateShell>
  );
}
