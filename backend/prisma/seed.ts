import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

function pad(n: number, width: number) {
  return String(n).padStart(width, '0');
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function keyFor(slug: string, i: number) {
  const suffix = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `GS-${slug.toUpperCase().slice(0, 12)}-${pad(i + 1, 3)}-${suffix}`;
}

function makeGameDescription(title: string) {
  const t = title.trim() || 'Trò chơi';
  return (
    `${t} đưa bạn vào một hành trình đầy nhịp độ với lối chơi linh hoạt, dễ tiếp cận nhưng vẫn có chiều sâu để bạn tối ưu chiến thuật theo phong cách riêng. ` +
    `Bạn sẽ khám phá nhiều khu vực được thiết kế tỉ mỉ, đối mặt với thử thách tăng dần và mở khoá các nâng cấp giúp thay đổi cách bạn tiếp cận từng màn chơi.\n\n` +
    `Điểm nổi bật của game nằm ở vòng lặp “chơi – nâng cấp – thử lại” cực kỳ cuốn: mỗi lần quay lại bạn sẽ mạnh hơn, hiểu hệ thống hơn và tìm ra cách xử lý thông minh hơn. ` +
    `Hệ thống nhiệm vụ đa dạng, phần thưởng rõ ràng và cảm giác tiến triển liên tục khiến trải nghiệm luôn mới mẻ. ` +
    `Dù bạn thích chơi nhanh để giải trí hay cày sâu để tối ưu, ${t} đều có đủ nội dung để bạn gắn bó trong thời gian dài.`
  );
}

async function main() {
  const countGames = 50;
  const keysPerGame = 25; // đủ để test checkout nhiều lần

  const titlesA = [
    'Stellar',
    'Neon',
    'Forest',
    'Void',
    'Sunset',
    'Shadow',
    'Crystal',
    'Iron',
    'Arc',
    'Pixel',
  ];
  const titlesB = [
    'Drift',
    'Runner',
    'Tales',
    'Protocol',
    'Drive',
    'Legends',
    'Frontier',
    'Arena',
    'Odyssey',
    'Chronicles',
  ];

  let createdGames = 0;
  let createdKeys = 0;
  let skipped = 0;

  for (let idx = 1; idx <= countGames; idx++) {
    const slug = `seed-game-${pad(idx, 3)}`;
    const title = `${titlesA[idx % titlesA.length]} ${titlesB[idx % titlesB.length]} ${pad(
      idx,
      2,
    )}`;

    const price = randInt(99000, 599000);
    const hasDiscount = Math.random() < 0.45;
    const discountPrice = hasDiscount ? Math.max(49000, price - randInt(10000, 90000)) : null;

    const existed = await prisma.game.findUnique({ where: { slug }, select: { id: true } });
    if (existed) {
      skipped++;
      continue;
    }

    const game = await prisma.game.create({
      data: {
        slug,
        title,
        description: makeGameDescription(title),
        price,
        discountPrice,
        coverUrl: null,
        stock: keysPerGame,
        status: 'PUBLISHED',
      },
      select: { id: true },
    });
    createdGames++;

    const keys = Array.from({ length: keysPerGame }).map((_, i) => ({
      gameId: game.id,
      key: keyFor(slug, i),
      status: 'AVAILABLE' as const,
    }));

    const res = await prisma.gameKey.createMany({
      data: keys,
      skipDuplicates: true,
    });
    createdKeys += res.count;
  }

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        ok: true,
        createdGames,
        createdKeys,
        skippedExistingGames: skipped,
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

