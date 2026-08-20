'use client';

import { CandidateCard } from '@pilketang/ui';
import { motion } from 'framer-motion';

const candidatesData = [
  {
    name: 'MUSBAR RAMADHAN',
    nim: '125140051',
    baseColor: 'navy' as const,
    kandidatNumber: 1,
    vision:
      "Mewujudkan nortbyte'25 sebagai angkatan yang kolaboratif, seling menghargai perbedaan, serta bertumbuh bersama tanpa menghilangkan karakter masing masing",
    imageSrc: '/images/musbar.png',
    missions: [
      'N: Nyata dalam kolaborasi (mendorong kolaborasi yang nyata baik akademik dan non akademik tanpa memandang latar belakang ataupun kemapuan)',
      'O: open space untuk semua karakter (menciptakan ruangan yang terbuka dan inklusif dengan beragam minat dan karakter) ',
      'R: Ringan tapi rutin (interaksi sederhana namun menumbuhkan keakraban angkatan tanpa memberatkan) ',
      'T: Tumbuh bareng, bukan saling membandingkan',
      'H: Harmoni dalam perbedaan(menjaga keharmonisan dan komunikasi yang sehat ditengah perbedaan, kemampuan, dan karakter tanpa adanya diskriminasi terhadap individu tertentu)',
    ],
  },
  {
    name: 'SEYSAR RIZKY SUJADI',
    nim: '125140148',
    baseColor: 'green' as const,
    kandidatNumber: 2,
    vision:
      'menjadikan NordByte sebagai wadah untuk berkembang di bidang akademik maupun non akademik dengan tujuan menggali potensi diri dari masing-masing individu anggota Nordbyte.',
    imageSrc: '/images/seysar.png',
    missions: [
      'Menyediakan sebuah forum khusus untuk masing-masing bidang minat dan bakat.',
      'Membangun komunikasi yang aktif dan terbuka dengan tujuan memperkuat hubungan antara anggota.',
      'Membentuk BPA (Badan Pengurus Angkatan) dengan tujuan agar kedepannya dapat bekerjasama untuk menyukseskan berbagai prokja angkatan.',
    ],
  },
];

export const CandidateSection = () => {
  return (
    <motion.section
      id="kandidat-section"
      className="flex flex-col min-h-screen container mx-auto py-10 pt-24 lg:gap-2"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-80px' }}
    >
      <motion.div
        variants={{
          hidden: { opacity: 0, y: 24 },
          visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
        }}
        className="flex items-center gap-4 px-4"
      >
        <div className="w-full border-t border-2 lg:border-4 rounded-xl" />
        <div className="flex flex-col items-center font-roster text-xl lg:text-3xl px-2 text-center">
          <div className="flex gap-2">
            <div>Kandidat</div>
            <div>Calon</div>
          </div>
          <div className="flex gap-2">
            <div>Ketua</div>
            <div>Angkatan</div>
          </div>
        </div>
        <div className="w-full border-t border-2 lg:border-4 rounded-xl" />
      </motion.div>

      <motion.p
        variants={{
          hidden: { opacity: 0, y: 24 },
          visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
        }}
        className="text-center text-xs lg:text-sm text-black/60 font-mono tracking-wide"
      >
        Ketuk kartu kandidat untuk melihat visi & misi
      </motion.p>

      <div className="hidden lg:flex justify-center gap-10 flex-wrap px-4">
        {candidatesData.map((candidate) => (
          <motion.div
            key={candidate.nim}
            variants={{
              hidden: { opacity: 0, y: 24 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
            }}
          >
            <CandidateCard
              name={candidate.name}
              nim={candidate.nim}
              baseColor={candidate.baseColor}
              kandidatNumber={candidate.kandidatNumber}
              vision={candidate.vision}
              missions={candidate.missions}
              imageSrc={candidate.imageSrc}
            />
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
};
