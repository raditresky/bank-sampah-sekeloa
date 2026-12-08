import { z } from 'zod';

export const updateSaldoKasSchema = z.object({
  userId: z.string().uuid().optional(),
  saldoKas: z
    .number()
    .min(0, 'Saldo kas tidak boleh bernilai negatif')
    .or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)),
  catatan: z.string().optional(),
});

export type UpdateSaldoKasInput = z.infer<typeof updateSaldoKasSchema>;

export const updatePotonganTunaiSchema = z.object({
  potonganTunaiPersen: z
    .number()
    .min(0, 'Potongan minimal 0%')
    .max(100, 'Potongan maksimal 100%')
    .or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)),
});

export type UpdatePotonganTunaiInput = z.infer<typeof updatePotonganTunaiSchema>;
