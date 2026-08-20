import { v4 as uuidv4 } from 'uuid';
import { db } from './client';
import { candidates, votingSessions } from './schema';

async function main() {
  console.log('🌱 Deleting old candidates...');

  // 1. Create or Update VotingSession (Pilketang 2025)
  const session = await db
    .insert(votingSessions)
    .values({
      id: 'session_pilketang_2025',
      startTime: new Date(),
      endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isActive: true,
      isPublished: false,
    })
    .onDuplicateKeyUpdate({ set: { isActive: true } });

  console.log('✅ VotingSession created:', session[0]?.insertId || 'existing');

  // 2. Candidate Data Caketang NordByte '25
  const candidatesData = [
    {
      id: uuidv4(),
      name: 'MUSBAR RAMADHAN',
      nim: '125140051',
      photoUrl: '/images/musbar.png',
      vision:
        "Mewujudkan nortbyte'25 sebagai angkatan yang kolaboratif, saling menghargai perbedaan, serta bertumbuh bersama tanpa menghilangkan karakter masing masing",
      mission:
        'N: Nyata dalam kolaborasi (mendorong kolaborasi yang nyata baik akademik dan non akademik tanpa memandang latar belakang ataupun kemampuan)\nO: open space untuk semua karakter (menciptakan ruangan yang terbuka dan inklusif dengan beragam minat dan karakter)\nR: Ringan tapi rutin (interaksi sederhana namun menumbuhkan keakraban angkatan tanpa memberatkan)\nT: Tumbuh bareng, bukan saling membandingkan\nH: Harmoni dalam perbedaan (menjaga keharmonisan dan komunikasi yang sehat ditengah perbedaan, kemampuan, dan karakter tanpa adanya diskriminasi terhadap individu tertentu)',
    },
    {
      id: uuidv4(),
      name: 'SEYSAR RIZKY SUJADI',
      nim: '125140148',
      photoUrl: '/images/seysar.png',
      vision:
        'menjadikan NordByte sebagai wadah untuk berkembang di bidang akademik maupun non akademik dengan tujuan menggali potensi diri dari masing-masing individu anggota Nordbyte.',
      mission:
        'Menyediakan sebuah forum khusus untuk masing-masing bidang minat dan bakat.\nMembangun komunikasi yang aktif dan terbuka dengan tujuan memperkuat hubungan antara anggota.\nMembentuk BPA (Badan Pengurus Angkatan) dengan tujuan agar kedepannya dapat bekerjasama untuk menyukseskan berbagai prokja angkatan.',
    },
  ];

  for (const candidate of candidatesData) {
    await db
      .insert(candidates)
      .values(candidate)
      .onDuplicateKeyUpdate({
        set: {
          name: candidate.name,
          vision: candidate.vision,
          mission: candidate.mission,
          photoUrl: candidate.photoUrl,
        },
      });
    console.log('✅ Candidate created:', candidate.name);
  }

  console.log('🎉 Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    // Connection pool will be closed by the process exit
  });
