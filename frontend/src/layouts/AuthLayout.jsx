import { Outlet } from 'react-router-dom';
import DandelionScene from '@/components/Dandelion/DandelionField';
import './AuthLayout.css';

export default function AuthLayout() {
  return (
    <div className="auth-layout">
      {/* Dandelion Background */}
      <DandelionScene />
      <div className="auth-content">
        <Outlet />
      </div>
    </div>
  );
}
