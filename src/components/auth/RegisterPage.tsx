import React from 'react';
import { LoginPage } from './LoginPage';

interface RegisterPageProps {
  onNavigate?: (path: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  return <LoginPage onNavigate={onNavigate} defaultMode="register" />;
};
