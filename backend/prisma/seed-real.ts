import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

type SteamFeaturedResponse = {
  featured_win?: { items?: SteamItem[] };
  specials?: { items?: SteamItem[] };
  coming_soon?: { items?: SteamItem[] };
  top_sellers?: { items?: SteamItem[] };
  new_releases?: { items?: SteamItem[] };
};

type SteamItem = {
  id: number; // appid
  name?: string;
  header_image?: string;
  final_price?: number; // cents
  currency?: string;
  is_free_game?: boolean;
};

function slugify(input: string) {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

function pad(n: number, width: number) {
  return String(n).padStart(width, '0');
}

function keyFor(appId: number, slug: string, i: number) {
  const suffix = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `STEAM-${appId}-${slug.toUpperCase().slice(0, 10)}-${pad(i + 1, 3)}-${suffix}`;
}

function pickSome<T>(arr: T[], count: number) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function makeGameDescription(title: string) {
  const t = title.trim() || 'Trò chơi';
  return (
    `${t} mang đến trải nghiệm giải trí trọn vẹn với nhịp chơi mượt, cơ chế rõ ràng và cảm giác “đã tay” ngay từ những phút đầu. ` +
    `Bối cảnh được xây dựng có điểm nhấn, hệ thống thử thách tăng dần hợp lý và nhiều tuỳ chọn nâng cấp giúp bạn tuỳ biến cách chơi theo sở thích.\n\n` +
    `Trong hành trình, bạn sẽ gặp các mục tiêu phụ, phần thưởng ẩn và những mốc tiến triển khiến mỗi phiên chơi đều có ý nghĩa. ` +
    `Game khuyến khích bạn thử nghiệm: đổi hướng build, thay đổi chiến thuật, tối ưu đường đi và cải thiện kỹ năng qua từng lần chơi. ` +
    `Nếu bạn đang tìm một tựa game vừa dễ tiếp cận vừa đủ chiều sâu để “cày” lâu dài, ${t} là lựa chọn đáng để thử.`
  );
}

async function fetchFeatured(): Promise<SteamFeaturedResponse | null> {
  const url = 'https://store.steampowered.com/api/featuredcategories?cc=us&l=en';
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'game_seller_seed/1.0' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as SteamFeaturedResponse;
  } catch {
    return null;
  }
}

async function main() {
  const targetGames = 50;
  const keysPerGame = 25;
  // Assumption: store uses VND. We'll convert USD cents -> VND using a fixed rate.
  const USD_TO_VND = 25000;

  // RESET DB (games + related data)
  // Vì schema hiện tại có FK từ OrderItem -> Game, GameKey -> Game, CartItem -> Game, Wishlist/Review -> Game...
  // nên muốn "xoá toàn bộ game" thì cần xoá luôn các bảng phụ thuộc để tránh lỗi FK.
  // Lưu ý: việc này cũng sẽ xoá luôn đơn hàng/transaction hiện có.
  await prisma.$transaction(async (tx) => {
    await tx.transaction.deleteMany({});
    await tx.orderItem.deleteMany({});
    await tx.order.deleteMany({});

    await tx.review.deleteMany({});
    await tx.wishlist.deleteMany({});
    await tx.cartItem.deleteMany({});
    await tx.gameKey.deleteMany({});
    await tx.gameCategory.deleteMany({});
    await tx.game.deleteMany({});
    // Category có self-relation, xoá sau khi đã xoá junction table
    await tx.category.deleteMany({});
  });

  // Seed categories (simple parent/child tree)
  const parentNames = ['Action', 'RPG', 'Strategy', 'Indie', 'Simulation', 'Sports'];
  const childMap: Record<string, string[]> = {
    Action: ['FPS', 'Hack & Slash', 'Rogue-lite'],
    RPG: ['JRPG', 'Action RPG', 'Open World'],
    Strategy: ['RTS', 'Turn-based', 'Card'],
    Indie: ['Pixel', 'Story Rich', 'Co-op'],
    Simulation: ['City Builder', 'Farming', 'Sandbox'],
    Sports: ['Racing', 'Football', 'Basketball'],
  };

  const parents = await Promise.all(
    parentNames.map((name) =>
      prisma.category.create({
        data: { name, slug: slugify(name) },
        select: { id: true, slug: true },
      }),
    ),
  );

  const children = await Promise.all(
    parents.flatMap((p) =>
      (childMap[parentNames.find((n) => slugify(n) === p.slug) ?? ''] ?? []).map((child) =>
        prisma.category.create({
          data: { name: child, slug: slugify(child), parentId: p.id },
          select: { id: true },
        }),
      ),
    ),
  );

  const allCategoryIds = [...parents.map((x) => x.id), ...children.map((x) => x.id)];

  const featured = await fetchFeatured();
  if (!featured) {
    throw new Error('Không fetch được dữ liệu từ Steam API.');
  }

  const pools: SteamItem[] = [
    ...(featured.featured_win?.items ?? []),
    ...(featured.specials?.items ?? []),
    ...(featured.top_sellers?.items ?? []),
    ...(featured.new_releases?.items ?? []),
    ...(featured.coming_soon?.items ?? []),
  ];

  const unique = new Map<number, SteamItem>();
  for (const it of pools) {
    if (!it?.id) continue;
    if (unique.has(it.id)) continue;
    unique.set(it.id, it);
  }

  const candidates = Array.from(unique.values())
    .filter((x) => !!x.name && !!x.header_image)
    .slice(0, 120);

  let createdGames = 0;
  let createdKeys = 0;
  let skippedExisting = 0;
  let createdGameCategories = 0;

  for (const it of candidates) {
    if (createdGames >= targetGames) break;

    const name = (it.name ?? '').trim();
    const baseSlug = slugify(name);
    if (!baseSlug) continue;

    // Make slug stable and unique by including appid
    const slug = `steam-${it.id}-${baseSlug}`.slice(0, 80);
    const existed = await prisma.game.findUnique({ where: { slug }, select: { id: true } });
    if (existed) {
      skippedExisting++;
      continue;
    }

    const cents = typeof it.final_price === 'number' ? it.final_price : null;
    const isFree = !!it.is_free_game || cents === 0;
    const priceVnd = isFree
      ? 0
      : cents
        ? Math.max(10000, Math.round((cents / 100) * USD_TO_VND))
        : Math.round((Math.random() * 500 + 99) * 1000);

    const game = await prisma.game.create({
      data: {
        slug,
        title: name,
        description: makeGameDescription(name),
        price: priceVnd,
        discountPrice: null,
        coverUrl: it.header_image ?? null,
        stock: keysPerGame,
        status: 'PUBLISHED',
      },
      select: { id: true },
    });
    createdGames++;

    // Assign 1-3 random categories per game
    const picked = pickSome(allCategoryIds, Math.floor(Math.random() * 3) + 1);
    const rel = await prisma.gameCategory.createMany({
      data: picked.map((categoryId) => ({ gameId: game.id, categoryId })),
      skipDuplicates: true,
    });
    createdGameCategories += rel.count;

    const keys = Array.from({ length: keysPerGame }).map((_, i) => ({
      gameId: game.id,
      key: keyFor(it.id, baseSlug, i),
      status: 'AVAILABLE' as const,
    }));
    const res = await prisma.gameKey.createMany({ data: keys, skipDuplicates: true });
    createdKeys += res.count;
  }

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        ok: true,
        source: 'steam-featuredcategories',
        createdGames,
        createdCategories: allCategoryIds.length,
        createdGameCategories,
        createdKeys,
        skippedExisting,
        reset: true,
        note: 'Giá convert USD->VND theo rate cố định (USD_TO_VND=25000).',
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

