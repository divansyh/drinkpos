import React, { useState } from 'react'
import { Droplets } from 'lucide-react'

export default function SensorIoT({ ingredients, limits, thresholds, coolerTemp, coolerHumidity, onSimulateStock, onSimulateTemp }) {
  const [tempVal, setTempVal] = useState(coolerTemp)

  const gaugeIngredients = ingredients.filter(i => i.name !== 'kopi')

  const getGaugeColor = (pct, isCritical) => {
    if (isCritical) return 'bubble'
    if (pct < 50) return 'yellow'
    return 'green'
  }

  return (
    <section id="sec-iot" className="content-section active">
      <div className="grid-2-1">
        {/* Cylinders / Gauges */}
        <div className="glass-card">
          <div className="card-header">
            <h3>Visualisasi Berat Bahan Baku Real-time</h3>
            <p>Timbangan sensor Load Cell + HX711 dipasang di bawah wadah penampung.</p>
          </div>
          <div className="card-body cylinders-flex">
            {gaugeIngredients.map(ing => {
              const pct = Math.round((ing.current_stock / (limits[ing.name] || 1)) * 100)
              const isCritical = ing.current_stock < (thresholds[ing.name] || 0)
              const liquidClass = getGaugeColor(pct, isCritical)

              return (
                <div key={ing.id} className="cylinder-container">
                  <div
                    className={`cylinder-gauge ${isCritical ? 'warning-pulse' : ''}`}
                    id={`gauge-${ing.name}`}
                    style={{ '--percent': `${pct}%` }}
                  >
                    <div className={`liquid ${liquidClass}`}></div>
                    <span className="gauge-label" id={`txt-gauge-${ing.name}`}>{pct}%</span>
                  </div>
                  <h4>{ing.display_name}</h4>
                  <p className="weight-desc" id={`lbl-weight-${ing.name}`}>
                    {ing.current_stock.toFixed(1)} {ing.unit} / {limits[ing.name]} {ing.unit}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Temperature Monitor */}
        <div className="glass-card flex-col justify-between">
          <div className="card-header">
            <h3>Kondisi Kulkas Pendingin</h3>
            <p>Sensor DHT22 dipasang di ruang pendingin susu.</p>
          </div>
          <div className="card-body flex-col center-all py-6">
            <div className="temp-display" id="temp-display-circle">
              <div className={`temp-circle ${coolerTemp > 8 ? 'alert' : ''}`}>
                <h2 id="iot-cooler-temp">{coolerTemp.toFixed(1)}</h2>
                <span>°C</span>
              </div>
            </div>
            <div className="humidity-display mt-4">
              <Droplets size={16} className="inline-blue" />
              <span className="label"> Kelembaban Kulkas: </span>
              <strong id="iot-cooler-humidity">{coolerHumidity.toFixed(1)}%</strong>
            </div>
          </div>
          <div className="card-footer-note">
            <p>Pembaruan data dari ESP32 setiap 10 detik</p>
          </div>
        </div>
      </div>

      {/* Simulation Controls */}
      <div className="glass-card mt-6">
        <div className="card-header">
          <h3>Simulasi Kendali Sensor Hardware</h3>
          <p>Uji kondisi perangkat keras di bawah ini untuk melihat reaksi dinamis sistem.</p>
        </div>
        <div className="card-body">
          <div className="sim-controls">
            {/* Bubuk Cokelat Slider */}
            <div className="sim-control-group">
              <label htmlFor="sim-input-bubuk_cokelat">
                Berat Bubuk Cokelat (gr):
              </label>
              <input
                type="range"
                id="sim-input-bubuk_cokelat"
                min="0"
                max="1000"
                step="1"
                value={ingredients.find(i => i.name === 'bubuk_cokelat')?.current_stock || 250}
                onChange={(e) => onSimulateStock('bubuk_cokelat', e.target.value)}
              />
              <span className="val-bubble" id="bubble-bubuk_cokelat">
                {(ingredients.find(i => i.name === 'bubuk_cokelat')?.current_stock || 250).toFixed(0)} gr
              </span>
            </div>

            {/* Temperature Slider */}
            <div className="sim-control-group">
              <label htmlFor="sim-input-temp">
                Suhu Lemari Pendingin (°C):
              </label>
              <input
                type="range"
                id="sim-input-temp"
                min="0"
                max="15"
                step="0.1"
                value={coolerTemp}
                onChange={(e) => onSimulateTemp(parseFloat(e.target.value))}
              />
              <span className="val-bubble" id="bubble-temp">
                {coolerTemp.toFixed(1)} °C
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
