// Small isolated tables may omit the app ledger (component/unit-test harnesses).
// App always supplies its shared escrow, so production wagers use the city Xu.
import type { CasiloMoney } from './casiloWallet'
/** An omitted ledger is for isolated UI tests, whose fake bot plays for fun. */
export const isolatedCasiloWallet: CasiloMoney = {
  xu: 0,
  spend: () => {},
  earn: () => {},
}
