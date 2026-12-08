import { prisma } from '../config/prisma';
import { kasPosRepository } from '../repositories/kaspos.repository';
import { JwtPayload } from '../utils/jwt.util';
import { Prisma } from '@prisma/client';
import { UpdateSaldoKasInput, UpdatePotonganTunaiInput } from '../validations/kaspos.validation';

export class KasPosService {
  async getPetugasKasList(currentUser: JwtPayload) {
    // Ambil data kas pos RW petugas saat ini agar tersinkronisasi per RW
    const user = await prisma.user.findUnique({
      where: { id: currentUser.id },
      select: {
        id: true,
        nama: true,
        nomorHp: true,
        role: true,
        rw: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return [];
    }

    // Saldo kas otomatis dihitung dari akumulasi transaksi setoran dikurangi pencairan yang disetujui di RW
    const totalSetoranAgg = await prisma.transaksiSampah.aggregate({
      where: { rwPos: user.rw },
      _sum: { totalHarga: true },
    });
    const totalSetoranRw = Number(totalSetoranAgg._sum.totalHarga || 0);

    const totalPencairanAgg = await prisma.pencairanTabungan.aggregate({
      where: {
        rwPos: user.rw,
        status: 'DISETUJUI',
      },
      _sum: { jumlahNominal: true },
    });
    const totalPencairanRw = Number(totalPencairanAgg._sum.jumlahNominal || 0);

    const saldoKasRw = Math.max(0, totalSetoranRw - totalPencairanRw);
    const kasPos = await kasPosRepository.findByRw(user.rw);

    return [
      {
        id: user.id,
        nama: user.rw,
        nomorHp: user.nomorHp,
        role: user.role,
        rw: user.rw,
        saldoKas: saldoKasRw,
        potonganTunaiPersen: kasPos ? Number(kasPos.potonganTunaiPersen || 0) : 0,
        updatedAt: kasPos?.updatedAt || new Date(),
      },
    ];
  }

  async updateSaldoKas(currentUser: JwtPayload, input: UpdateSaldoKasInput): Promise<any> {
    throw new Error('Saldo kas dihitung otomatis dari akumulasi transaksi nasabah dan pencairan per RW, sehingga tidak dapat diubah manual.');
  }

  async updatePotonganTunai(currentUser: JwtPayload, input: UpdatePotonganTunaiInput) {
    const rw = currentUser.rw;
    const persen = Number(input.potonganTunaiPersen);

    if (isNaN(persen) || persen < 0 || persen > 100) {
      const error: any = new Error('Persentase potongan harus antara 0% sampai 100%.');
      error.statusCode = 400;
      throw error;
    }

    const updated = await prisma.kasPos.upsert({
      where: { rw },
      update: {
        potonganTunaiPersen: new Prisma.Decimal(persen),
      },
      create: {
        rw,
        namaUnit: `Pos Bank Sampah ${rw}`,
        saldoKas: new Prisma.Decimal(0),
        targetKg: new Prisma.Decimal(500),
        potonganTunaiPersen: new Prisma.Decimal(persen),
      },
    });

    return {
      rw: updated.rw,
      namaUnit: updated.namaUnit,
      potonganTunaiPersen: Number(updated.potonganTunaiPersen),
    };
  }
}

export const kasPosService = new KasPosService();
