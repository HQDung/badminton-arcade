import { useEffect, useState } from 'react'
import { Fishing } from '../ui/SunsetCatch'
import { FishingCloudPanel } from '../save/FishingCloudPanel'
import { cloudStorage, fishingStore, type CloudConflict } from '../save/fishingSave'
import type { Locale } from '../i18n/fishingI18n'

type FishingProps = Parameters<typeof Fishing>[0] & { locale: Locale }

export default function FishingOverlay(props: FishingProps) {
  const [conflict, setConflict] = useState<CloudConflict | null>(null)
  const [restoreKey, setRestoreKey] = useState(0)
  const [onHome, setOnHome] = useState(true)

  useEffect(() => {
    void fishingStore.init(cloudStorage({ onConflict: setConflict })).catch(() => { /* keep local state */ })
  }, [])

  const { locale: fishingLocale, ...fishingProps } = props
  return (
    <>
      <Fishing key={restoreKey} {...fishingProps} onHomeChange={setOnHome} />
      <FishingCloudPanel
        locale={fishingLocale}
        conflict={conflict}
        onConflict={setConflict}
        onClearConflict={() => setConflict(null)}
        onRestored={() => setRestoreKey(k => k + 1)}
        showTrigger={onHome}
      />
    </>
  )
}
