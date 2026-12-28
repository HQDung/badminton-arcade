import type { Copy } from '../i18n'
import { Sheet } from '../Sheet'
import { DevicePanel } from './DevicePanel'
import '../characterStudio.css'

export function PairPage({ code, text, onClose = () => location.reload() }: { code: string; text: Copy; onClose?: () => void }) {
  return <main className="arcade">
    <Sheet title={text.arcadeCloud.devices} closeLabel={text.arcadeCloud.closePair} placement="center" className="cloud-pair-page"
      onClose={onClose}>
      <DevicePanel initialCode={code} text={text.arcadeCloud} />
    </Sheet>
  </main>
}
