import { useEffect, useState } from 'react'
import { Fishing } from '../../SunsetCatch'
import { FishingCloudPanel } from '../../FishingCloudPanel'
import { cloudStorage, fishingStore, type CloudConflict } from '../../fishingSave'
import type { Locale } from '../../fishingI18n'

type FishingProps = Parameters<typeof Fishing>[0] & { locale: Locale }

export default function FishingOverlay(props: FishingProps) {
  const [conflict, setConflict] = useState<CloudConflict | null>(null)
  const [restoreKey, setRestoreKey] = useState(0)

  useEffect(() => {
    void fishingStore.init(cloudStorage({ onConflict: setConflict })).catch(() => { /* keep local state */ })
  }, [])

  const { locale: fishingLocale, ...fishingProps } = props
  return (
    <>
      <Fishing key={restoreKey} {...fishingProps} />
      <FishingCloudPanel
        locale={fishingLocale}
        conflict={conflict}
        onConflict={setConflict}
        onClearConflict={() => setConflict(null)}
        onRestored={() => setRestoreKey(k => k + 1)}
      />
    </>
  )
}
