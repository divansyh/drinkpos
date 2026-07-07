import React from 'react'
import {
  CupSoda, LayoutDashboard, ShoppingCart, Cpu,
  BrainCircuit, Truck, User
} from 'lucide-react'

const navItems = [
  { id: 'dashboard', label: 'Dasbor Utama', icon: LayoutDashboard },
  { id: 'pos', label: 'Kasir POS', icon: ShoppingCart },
  { id: 'iot', label: 'Sensor IoT', icon: Cpu, badge: true },
  { id: 'ai', label: 'Prediksi AI', icon: BrainCircuit },
  { id: 'supplier', label: 'Supplier Hub', icon: Truck },
]

export default function Sidebar({ activeSection, onNavigate, alertCount, isOffline }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="logo-icon">
          <CupSoda className="logo-svg" />
        </div>
        <div className="logo-text">
          <h2>Drink<span>POS</span></h2>
          <p>Sistem Terintegrasi</p>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map(({ id, label, icon: Icon, badge }) => (
          <a
            key={id}
            href="#"
            className={`nav-item ${activeSection === id ? 'active' : ''}`}
            onClick={(e) => { e.preventDefault(); onNavigate(id) }}
          >
            <Icon size={18} />
            <span>{label}</span>
            {badge && alertCount > 0 && (
              <span className="badge">{alertCount}</span>
            )}
          </a>
        ))}
      </nav>

      <div className="sidebar-footer">
        {isOffline && (
          <div className="offline-badge">
            <span>⚡ Mode Offline</span>
          </div>
        )}
        <div className="user-profile">
          <div className="avatar">D</div>
          <div className="user-info">
            <h4>Divan Dwi S.</h4>
            <p>Administrator</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
