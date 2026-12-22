import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../services/api';

const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setIsError(false);

    try {
      const response = await authApi.forgotPassword(email);
      setMessage(response.message || 'Si el email está registrado, vas a recibir un correo con instrucciones.');
      setSubmitted(true);
    } catch (error: any) {
      setIsError(true);
      setMessage(
        error.response?.data?.message ||
        'Ocurrió un error. Por favor, inténtalo de nuevo.'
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
        <h2 style={titleStyle}>Recuperar Contraseña</h2>
        <p style={paragraphStyle}>
          Ingresá tu dirección de correo electrónico y te enviaremos un enlace para restablecer tu contraseña.
        </p>
        {!submitted ? (
          <form onSubmit={handleSubmit}>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Email"
              disabled={loading}
              style={inputStyle}
            />
            <button type="submit" style={buttonStyle} disabled={loading}>
              {loading ? 'Enviando...' : 'Enviar Enlace'}
            </button>
          </form>
        ) : null}
        {message && <p style={messageStyle}>{message}</p>}
        <button type="button" style={linkStyle} onClick={() => navigate('/login')}>
          Volver a Iniciar Sesión
        </button>
      </div>
    </div>
  );
};

export default ForgotPassword;
