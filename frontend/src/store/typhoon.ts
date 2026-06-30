import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface TrackPoint {
  lat: number; lng: number; date: string
  intensity: string; wind: number; pressure: number
}
export interface Typhoon {
  id: number; name: string; year: number; maxIntensity: string
  maxWind: number; minPressure: number; affectedAreas: string
  landfall: number; track: TrackPoint[]
}

export const INTENSITY_GRADES = [
  { name: '超强台风', color: '#dc2626', range: '≥51 m/s' },
  { name: '强台风', color: '#ea580c', range: '41-50 m/s' },
  { name: '台风', color: '#d97706', range: '32-40 m/s' },
  { name: '强热带风暴', color: '#65a30d', range: '24-31 m/s' },
  { name: '热带风暴', color: '#0891b2', range: '17-23 m/s' },
  { name: '热带低压', color: '#475569', range: '<17 m/s' },
]

function intensityFromWind(wind: number): string {
  if (wind >= 51) return '超强台风'
  if (wind >= 41) return '强台风'
  if (wind >= 32) return '台风'
  if (wind >= 24) return '强热带风暴'
  if (wind >= 17) return '热带风暴'
  return '热带低压'
}

function genTrack(startLat: number, startLng: number, days: number): TrackPoint[] {
  const points: TrackPoint[] = []
  let lat = startLat, lng = startLng
  let wind = 20, pressure = 1000
  for (let d = 0; d < days; d++) {
    lat += (Math.random() - 0.3) * 1.5
    lng -= Math.random() * 2 + 0.5
    if (d < days * 0.4) { wind = Math.min(65, wind + Math.random() * 6); pressure = Math.max(900, pressure - Math.random() * 10) }
    else { wind = Math.max(15, wind - Math.random() * 5); pressure = Math.min(1010, pressure + Math.random() * 8) }
    const date = new Date(2023, 6 + Math.floor(d / 10), (d % 10) + 1).toISOString().slice(0, 10)
    points.push({ lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, date, intensity: intensityFromWind(wind), wind: Math.round(wind), pressure: Math.round(pressure) })
  }
  return points
}

const MOCK_TYPHOONS: Omit<Typhoon, 'track'>[] = [
  { id: 1, name: '杜苏芮(2023)', year: 2023, maxIntensity: '超强台风', maxWind: 62, minPressure: 900, affectedAreas: '福建/浙江', landfall: 2 },
  { id: 2, name: '海葵(2023)', year: 2023, maxIntensity: '台风', maxWind: 38, minPressure: 960, affectedAreas: '广东', landfall: 1 },
  { id: 3, name: '卡努(2023)', year: 2023, maxIntensity: '超强台风', maxWind: 55, minPressure: 915, affectedAreas: '日本/韩国', landfall: 2 },
  { id: 4, name: '苏拉(2023)', year: 2023, maxIntensity: '强台风', maxWind: 48, minPressure: 935, affectedAreas: '广东/福建', landfall: 2 },
  { id: 5, name: '小犬(2023)', year: 2023, maxIntensity: '超强台风', maxWind: 60, minPressure: 905, affectedAreas: '台湾', landfall: 1 },
  { id: 6, name: '雷伊(2021)', year: 2021, maxIntensity: '超强台风', maxWind: 65, minPressure: 895, affectedAreas: '菲律宾', landfall: 3 },
  { id: 7, name: '璨树(2021)', year: 2021, maxIntensity: '超强台风', maxWind: 62, minPressure: 900, affectedAreas: '台湾/福建', landfall: 2 },
  { id: 8, name: '烟花(2021)', year: 2021, maxIntensity: '台风', maxWind: 38, minPressure: 950, affectedAreas: '浙江', landfall: 2 },
  { id: 9, name: '利奇马(2019)', year: 2019, maxIntensity: '超强台风', maxWind: 62, minPressure: 900, affectedAreas: '浙江/山东', landfall: 2 },
  { id: 10, name: '山竹(2018)', year: 2018, maxIntensity: '超强台风', maxWind: 65, minPressure: 895, affectedAreas: '广东', landfall: 1 },
]

export const useTyphoonStore = defineStore('typhoon', () => {
  const typhoons = ref<Typhoon[]>([])
  const current = ref<Typhoon | null>(null)
  const animationIndex = ref(-1)
  const isPlaying = ref(false)
  let animTimer: ReturnType<typeof setInterval> | null = null

  function loadTyphoons() {
    typhoons.value = MOCK_TYPHOONS.map((t, i) => ({ ...t, track: genTrack(18 + i, 155 - i * 3, 15 + i * 2) }))
    if (typhoons.value.length > 0) selectTyphoon(typhoons.value[0])
  }

  function selectTyphoon(t: Typhoon) {
    current.value = t
    animationIndex.value = -1
    stopAnimation()
  }

  function intensityColor(intensity: string): string {
    const grade = INTENSITY_GRADES.find(g => g.name === intensity)
    return grade?.color || '#475569'
  }

  function playAnimation() {
    if (!current.value) return
    isPlaying.value = true
    animationIndex.value = 0
    animTimer = setInterval(() => {
      if (!current.value || animationIndex.value >= current.value.track.length - 1) {
        stopAnimation(); return
      }
      animationIndex.value++
    }, 300)
  }

  function stopAnimation() {
    isPlaying.value = false
    if (animTimer) { clearInterval(animTimer); animTimer = null }
  }

  return { typhoons, current, animationIndex, isPlaying, loadTyphoons, selectTyphoon, intensityColor, playAnimation, stopAnimation }
})
