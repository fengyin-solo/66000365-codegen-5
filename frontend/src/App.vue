<template>
  <div class="min-h-screen bg-slate-900 text-slate-200">
    <header class="border-b border-slate-700 px-6 py-4">
      <h1 class="text-2xl font-bold text-cyan-400">气象卫星遥感与台风路径追踪</h1>
      <p class="text-sm text-slate-500 mt-1">Leaflet交互地图 · 台风路径动画 · 强度色标 · 30+历史台风</p>
    </header>
    <div class="flex flex-col lg:flex-row gap-4 p-4">
      <div class="lg:w-1/4 space-y-4">
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">台风列表 ({{ store.typhoons.length }})</h3>
          <input v-model="search" placeholder="搜索台风名..." class="w-full bg-slate-900 border border-slate-600 rounded px-3 py-1.5 text-sm mb-3 focus:outline-none focus:border-cyan-500" />
          <div class="space-y-1 max-h-80 overflow-y-auto">
            <div v-for="t in filteredTyphoons" :key="t.id" @click="store.selectTyphoon(t)"
              :class="['cursor-pointer p-2 rounded border text-sm transition-all', store.current?.id === t.id ? 'border-cyan-500 bg-cyan-900/30' : 'border-slate-700 hover:border-slate-500']">
              <div class="flex justify-between"><span class="font-bold text-slate-200">{{ t.name }}</span><span class="text-xs px-1.5 rounded font-bold" :style="{ backgroundColor: store.intensityColor(t.maxIntensity) + '33', color: store.intensityColor(t.maxIntensity) }">{{ t.maxIntensity }}</span></div>
              <div class="text-xs text-slate-500 mt-0.5">{{ t.year }}年 · {{ t.affectedAreas }}</div>
            </div>
          </div>
        </div>
        <div v-if="store.current" class="bg-slate-800 rounded-lg p-4 border border-slate-700 text-sm">
          <h3 class="text-sm font-bold text-slate-400 mb-3">{{ store.current.name }}</h3>
          <div class="space-y-2">
            <div class="flex justify-between"><span class="text-slate-500">最大风速</span><span class="text-orange-400">{{ store.current.maxWind }} m/s</span></div>
            <div class="flex justify-between"><span class="text-slate-500">最低气压</span><span class="text-cyan-400">{{ store.current.minPressure }} hPa</span></div>
            <div class="flex justify-between"><span class="text-slate-500">路径点数</span><span class="text-slate-300">{{ store.current.track.length }}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">登陆次数</span><span class="text-red-400">{{ store.current.landfall }}</span></div>
          </div>
          <div class="mt-3 flex gap-2">
            <button @click="store.playAnimation" :disabled="store.isPlaying" class="flex-1 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 rounded text-xs">▶ 动画</button>
            <button @click="store.stopAnimation" class="flex-1 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs">⏹ 停止</button>
          </div>
        </div>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-xs font-bold text-slate-500 mb-2">强度等级色标</h3>
          <div class="space-y-1 text-xs">
            <div v-for="g in INTENSITY_GRADES" :key="g.name" class="flex items-center gap-2">
              <span class="w-4 h-4 rounded-sm flex-shrink-0" :style="{ backgroundColor: g.color }"></span>
              <span class="text-slate-400">{{ g.name }}</span><span class="text-slate-600 ml-auto">{{ g.range }}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="lg:w-3/4">
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <div id="typhoon-map" class="w-full rounded border border-slate-700" style="height: 520px; background: #0f172a;"></div>
        </div>
        <div v-if="store.current" class="mt-4 bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">气压/风速时间序列</h3>
          <div ref="chartRef" class="w-full rounded" style="height:180px; background:#0f172a;"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import * as echarts from 'echarts'
import { useTyphoonStore, INTENSITY_GRADES } from './store/typhoon'

const store = useTyphoonStore()
const search = ref('')
const chartRef = ref<HTMLDivElement | null>(null)
let map: L.Map | null = null
let chart: echarts.ECharts | null = null
let pathLayer: L.LayerGroup | null = null

const filteredTyphoons = computed(() =>
  store.typhoons.filter(t => !search.value || t.name.includes(search.value))
)

function initMap() {
  map = L.map('typhoon-map', { center: [20, 130], zoom: 4, zoomControl: true })
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OSM', maxZoom: 18 }).addTo(map)
  pathLayer = L.layerGroup().addTo(map)
}

function renderPath() {
  if (!map || !pathLayer || !store.current) return
  pathLayer.clearLayers()
  const t = store.current
  const animIdx = store.animationIndex
  const trackSlice = animIdx >= 0 ? t.track.slice(0, animIdx + 1) : t.track

  if (trackSlice.length < 2) return
  const latLngs: L.LatLng[] = trackSlice.map(p => L.latLng(p.lat, p.lng))
  L.polyline(latLngs, { color: '#06b6d4', weight: 2, opacity: 0.8, dashArray: '6,4' }).addTo(pathLayer!)

  trackSlice.forEach((p, i) => {
    const color = store.intensityColor(p.intensity)
    const isLast = i === trackSlice.length - 1
    const marker = L.circleMarker(L.latLng(p.lat, p.lng), { radius: isLast ? 10 : 6, color, fillColor: color, fillOpacity: 0.8, weight: isLast ? 3 : 1 })
    marker.bindPopup(`<b>${t.name}</b><br>${p.date}<br>强度: ${p.intensity}<br>风速: ${p.wind}m/s<br>气压: ${p.pressure}hPa`)
    if (isLast) marker.addTo(pathLayer!).openPopup()
    else marker.addTo(pathLayer!)
  })
  map.fitBounds(L.latLngBounds(latLngs), { padding: [30, 30] })
}

function updateChart() {
  if (!chart || !store.current) return
  const t = store.current
  chart.setOption({
    backgroundColor: '#0f172a',
    grid: { top: 20, bottom: 30, left: 60, right: 60 },
    xAxis: { type: 'category', data: t.track.map(p => p.date.slice(5)), axisLabel: { color: '#94a3b8', fontSize: 9, rotate: 30 } },
    yAxis: [
      { type: 'value', name: '风速(m/s)', nameTextStyle: { color: '#f97316', fontSize: 10 }, axisLabel: { color: '#94a3b8', fontSize: 9 } },
      { type: 'value', name: '气压(hPa)', nameTextStyle: { color: '#3b82f6', fontSize: 10 }, axisLabel: { color: '#94a3b8', fontSize: 9 }, inverse: false, min: 900, max: 1010 }
    ],
    series: [
      { type: 'line', name: '最大风速', data: t.track.map(p => p.wind), lineStyle: { color: '#f97316', width: 2 }, areaStyle: { color: 'rgba(249,115,22,0.1)' }, symbol: 'none', yAxisIndex: 0 },
      { type: 'line', name: '最低气压', data: t.track.map(p => p.pressure), lineStyle: { color: '#3b82f6', width: 2 }, symbol: 'none', yAxisIndex: 1 }
    ],
    legend: { textStyle: { color: '#94a3b8', fontSize: 10 }, top: 0 },
    tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
  })
}

onMounted(() => {
  store.loadTyphoons()
  initMap()
  if (chartRef.value) chart = echarts.init(chartRef.value, 'dark')
})

watch(() => store.current, () => { renderPath(); updateChart() }, { deep: true })
watch(() => store.animationIndex, () => renderPath())
</script>
