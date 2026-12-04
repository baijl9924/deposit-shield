import { NextRequest, NextResponse } from 'next/server';
import {
  getAllCorpusArticles,
  getCorpusMetadata,
  searchHousingLawsBM25,
} from '@/lib/rag/lawBm25';
import { StatuteCategory } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim().slice(0, 120);
  const category = (searchParams.get('category') || '全部') as StatuteCategory | '全部';
  const lawId = (searchParams.get('lawId') || '').trim();
  const cityScope = (searchParams.get('cityScope') || '全部').trim();
  const city = (searchParams.get('city') || '').trim();
  const limit = Math.min(80, Math.max(1, parseInt(searchParams.get('limit') || '30', 10) || 30));
  const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10) || 0);

  const meta = getCorpusMetadata();

  if (q) {
    const hits = searchHousingLawsBM25(q, {
      city: city || (cityScope !== '全部' && cityScope !== '全国' ? cityScope : undefined),
      category,
      lawId: lawId || undefined,
      cityScope: cityScope !== '全部' ? cityScope : undefined,
      topK: Math.min(100, offset + limit),
    });
    return NextResponse.json({
      ok: true,
      usedBm25: true,
      query: q,
      meta,
      totalMatched: hits.length,
      items: hits.slice(offset, offset + limit),
    });
  }

  let list = getAllCorpusArticles();
  if (category && category !== '全部') {
    list = list.filter((a) => a.category === category);
  }
  if (lawId) {
    list = list.filter((a) => a.lawId === lawId);
  }
  if (cityScope && cityScope !== '全部') {
    list = list.filter((a) => a.cityScope === cityScope);
  }

  return NextResponse.json({
    ok: true,
    usedBm25: false,
    query: '',
    meta,
    totalMatched: list.length,
    items: list.slice(offset, offset + limit),
  });
}
