import fallbackUrl from '../../../../assets/fishing/phase5a/fallback.png'

export type Phase5aRegionKey = 'volcanic' | 'clockwork' | 'mirage' | 'maelstrom' | 'starlight'

export type Phase5aRegionLayers = {
  sky: HTMLImageElement
  far: HTMLImageElement
  water: HTMLImageElement
  bottom: HTMLImageElement
  underwater: HTMLImageElement
  effect0: HTMLImageElement
  effect1: HTMLImageElement
}

export type Phase5aArt = {
  fallback: HTMLImageElement
  regions: Record<Phase5aRegionKey, Phase5aRegionLayers>
}

const regionAssets = import.meta.glob('../../../../assets/fishing/phase5a/*/*.png', { eager: true, import: 'default' }) as Record<string, string>

function loadImg(src: string, onLoad?: () => void) {
  const img = new Image()
  if (onLoad) img.addEventListener('load', onLoad)
  img.src = src
  return img
}

function assetUrl(region: Phase5aRegionKey, file: string) {
  return regionAssets[`../../../../assets/fishing/phase5a/${region}/${file}`] ?? ''
}

export function createPhase5aArt(onLoad?: () => void): Phase5aArt {
  const loadRegion = (region: Phase5aRegionKey): Phase5aRegionLayers => ({
    sky: loadImg(assetUrl(region, 'sky.png'), onLoad),
    far: loadImg(assetUrl(region, 'far.png'), onLoad),
    water: loadImg(assetUrl(region, 'water.png'), onLoad),
    bottom: loadImg(assetUrl(region, 'bottom.png'), onLoad),
    underwater: loadImg(assetUrl(region, 'underwater.png'), onLoad),
    effect0: loadImg(assetUrl(region, 'effect-0.png'), onLoad),
    effect1: loadImg(assetUrl(region, 'effect-1.png'), onLoad),
  })
  return {
    fallback: loadImg(fallbackUrl, onLoad),
    regions: {
      volcanic: loadRegion('volcanic'),
      clockwork: loadRegion('clockwork'),
      mirage: loadRegion('mirage'),
      maelstrom: loadRegion('maelstrom'),
      starlight: loadRegion('starlight'),
    },
  }
}

export function disposePhase5aArt(art: Phase5aArt, onLoad?: () => void) {
  if (!onLoad) return
  art.fallback.removeEventListener('load', onLoad)
  for (const region of Object.values(art.regions)) {
    region.sky.removeEventListener('load', onLoad)
    region.far.removeEventListener('load', onLoad)
    region.water.removeEventListener('load', onLoad)
    region.bottom.removeEventListener('load', onLoad)
    region.underwater.removeEventListener('load', onLoad)
    region.effect0.removeEventListener('load', onLoad)
    region.effect1.removeEventListener('load', onLoad)
  }
}
