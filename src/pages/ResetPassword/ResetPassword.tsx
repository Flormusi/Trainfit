import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { authApi } from '../../services/api';

const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useParams<{ token: string }>();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      setIsError(true);
      setMessage('Enlace de recuperación inválido.');
      return;
    }

    if (password.length < 6) {
      setIsError(true);
      setMessage('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setIsError(true);
      setMessage('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    setMessage('');
    setIsError(false);

    try {
      await authApi.resetPassword(token, password);
      toast.success('Contraseña actualizada correctamente. Ya podés iniciar sesión.');
      navigate('/login');
    } catch (error: any) {
      setIsError(true);
      setMessage(
        error.response?.data?.message ||
        'El enlace de recuperación es inválido o expiró. Solicitá uno nuevo.'
      );
    } finally {
      setLoading(false);
    }
  };

  const pageStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    backgroundColor: '#000000',
    color: '#FFFFFF',
    fontFamily: 'Poppins, Arial, sans-serif',
    padding: '20px',
  };

  const containerStyle: React.CSSProperties = {
    backgroundColor: '#1E1E1E',
    padding: '40px',
    borderRadius: '8px',
    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.2)',
    width: '100%',
    maxWidth: '450px',
    textAlign: 'center',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 15px',
    marginBottom: '20px',
    borderRadius: '4px',
    border: 'none',
    backgroundColor: '#2C2C2C',
    color: '#FFFFFF',
    fontSize: '16px',
    boxSizing: 'border-box',
  };

  const buttonStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 15px',
    border: 'none',
    borderRadius: '4px',
    backgroundColor: loading ? '#7a1f1f' : '#FF0000',
    color: 'white',
    cursor: loading ? 'default' : 'pointer',
    fontSize: '16px',
    fontWeight: 'bold',
    textTransform: 'uppercase',
  };

  const titleStyle: React.CSSProperties = {
    marginBottom: '10px',
    fontSize: '28px',
    fontWeight: 'bold',
  };

  const paragraphStyle: React.CSSProperties = {
    marginBottom: '30px',
    fontSize: '16px',
    color: '#B0B0B0',
  };

  const messageStyle: React.CSSProperties = {
    marginTop: '20px',
    color: isError ? '#FF6B6B' : '#A0D9A0',
    fontSize: '14px',
  };

  const linkStyle: React.CSSProperties = {
    marginTop: '20px',
    background: 'none',
    color: 'white',
    fontWeight: 'bold',
    border: 'none',
    cursor: 'pointer',
    fontSize: '15px',
    textDecoration: 'underline',
  };

  return (
    <div style={pageStyle}>
      <div style={containerStyle}>
        <h2 style={titleStyle}>Nueva Contraseña</h2>
        <p style={paragraphStyle}>
          Ingresá tu nueva contraseña para tu cuenta de TrainFit.
        </p>
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="Nueva contraseña"
            disabled={loading}
            style={inputStyle}
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            placeholder="Confirmar contraseña"
            disabled={loading}
            style={inputStyle}
          />
          <button type="submit" style={buttonStyle} disabled={loading}>
            {loading ? 'Guardando...' : 'Guardar Contraseña'}
          </button>
        </form>
        {message && <p style={messageStyle}>{message}</p>}
        <button type="button" style={linkStyle} onClick={() => navigate('/login')}>
          Volver a Iniciar Sesión
        </button>
      </div>
    </div>
  );
};

export default ResetPassword;
