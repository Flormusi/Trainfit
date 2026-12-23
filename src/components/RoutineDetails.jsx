import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import './RoutineDetails.css';
import axios from '../services/axiosConfig';
import jsPDF from 'jspdf';

const getImageAsBase64 = async (imageUrl) => {
  try {
    const optimizedUrl = imageUrl.includes('cloudinary.com')
      ? imageUrl.replace('/upload/', '/upload/w_200,f_jpg,q_70/')
      : imageUrl;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(optimizedUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) return null;
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const RoutineDetails = () => {
  const { routineId, clientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [isDownloading, setIsDownloading] = useState(false);
  const { user } = useAuth();
  const [routine, setRoutine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeDay, setActiveDay] = useState(1);
  const [selectedExercise, setSelectedExercise] = useState(null);

  // Determinar si es vista de entrenador o cliente
  const isTrainerView = location.pathname.includes('/trainer/');
  const isClientView = location.pathname.includes('/client/');

  useEffect(() => {
    const fetchRoutineDetails = async () => {
      try {
        setLoading(true);
        let url;
        if (isTrainerView) {
          url = `/trainer/routines/${routineId}`;
        } else {
          // Ruta correcta para obtener detalles de rutina como cliente
          url = `/routines/${routineId}`;
        }

        const response = await axios.get(url);
        const data = response?.data ?? {};
        setRoutine(data.data || data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchRoutineDetails();
  }, [routineId, isTrainerView]);

  // Normalizar día y asegurar que exista al menos el día 1
  const getDayNumber = (value) => {
    if (typeof value === 'number') return value || 1;
    if (typeof value === 'string') {
      const n = parseInt(value, 10);
      return Number.isNaN(n) ? 1 : n;
    }
    return 1;
  };

  // Agrupar ejercicios por día con normalización
  const { exercisesByDay, days } = useMemo(() => {
    const byDay = {};
    const exs = Array.isArray(routine?.exercises) ? routine.exercises : [];
    exs.forEach((exercise) => {
      const d = getDayNumber(exercise?.day);
      if (!byDay[d]) byDay[d] = [];
      byDay[d].push(exercise);
    });
    const ds = Object.keys(byDay).map((k) => parseInt(k, 10)).sort((a, b) => a - b);
    return { exercisesByDay: byDay, days: ds };
  }, [routine]);

  // Ajustar activeDay al primer día válido cuando cambie la rutina
  useEffect(() => {
    if (days.length > 0 && !days.includes(activeDay)) {
      setActiveDay(days[0]);
    }
  }, [days]);

  const handleDayChange = (day) => {
    setActiveDay(day);
  };

  const handleExerciseClick = (exercise) => {
    setSelectedExercise(exercise);
  };

  const handleCloseDetails = () => {
    setSelectedExercise(null);
  };

  const handleEditRoutine = () => {
    if (isTrainerView) {
      navigate(`/trainer/routines/${routineId}/edit`);
    } else {
      // Los clientes no pueden editar rutinas
      alert('Solo los entrenadores pueden editar rutinas.');
    }
  };

  const handleDeleteRoutine = async () => {
    const confirmDelete = window.confirm(
      `¿Estás seguro de que quieres eliminar la rutina "${routine.name}"?\n\nEsta acción no se puede deshacer.`
    );
    
    if (!confirmDelete) return;

    try {
      let url;
      if (isTrainerView) {
        url = `/trainer/routines/${routineId}`;
      } else {
        url = `/client/routines/${routineId}`;
      }

      await axios.delete(url);
      alert(`✅ Rutina "${routine.name}" eliminada exitosamente.`);
      const fromLibrary = (location.state && location.state.fromLibrary) || false;
      const folder = location.state && location.state.folder;
      if (fromLibrary) {
        navigate('/trainer/routines/library', { state: { folder } });
      } else {
        navigate(-1); // Volver a la página anterior
      }
    } catch (error) {
      console.error("Error al eliminar la rutina:");
      alert('❌ Error al eliminar la rutina. Por favor, inténtalo de nuevo.');
    }
  };

  const downloadPDF = async () => {
    if (!routine || isDownloading) return;
    setIsDownloading(true);
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      let yPosition = 0;

      const trainfitRed = [220, 38, 38];
      const trainfitBlack = [10, 10, 10];
      const trainfitLightGray = [156, 163, 175];
      const trainfitWhite = [255, 255, 255];

      const drawHeader = () => {
        const headerH = 24;
        pdf.setFillColor(...trainfitBlack);
        pdf.rect(0, 0, pageWidth, headerH, 'F');
        pdf.setTextColor(...trainfitRed);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(16);
        pdf.text('TRAINFIT', 12, 12);
        pdf.setFontSize(7);
        pdf.setTextColor(...trainfitLightGray);
        pdf.setFont('helvetica', 'normal');
        pdf.text('FITNESS & TRAINING', 12, 18);

        const safeName = (routine.name || 'Rutina').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(13);
        pdf.setTextColor(...trainfitWhite);
        pdf.text(safeName, pageWidth / 2 + 15, 14, { align: 'center' });

        return headerH;
      };

      yPosition = drawHeader() + 8;

      const tableStartX = 10;
      const tableWidth = pageWidth - 20;
      const colW = [8, 22, 76, 20, 20, 24, 20];
      const headers = ['#', 'Img', 'Ejercicio', 'Series', 'Reps', 'Descanso', 'RiR'];
      const rowH = 20;
      const headerH2 = 8;

      const drawTableHeader = () => {
        pdf.setFillColor(...trainfitRed);
        pdf.rect(tableStartX, yPosition, tableWidth, headerH2, 'F');
        pdf.setTextColor(...trainfitWhite);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7);
        let x = tableStartX;
        headers.forEach((h, i) => {
          pdf.text(h, x + colW[i] / 2, yPosition + 5.5, { align: 'center' });
          x += colW[i];
        });
        yPosition += headerH2;
        pdf.setTextColor(...trainfitBlack);
        pdf.setFont('helvetica', 'normal');
      };

      for (const day of days) {
        const exercises = exercisesByDay[day] || [];

        if (yPosition + headerH2 + rowH > pageHeight - 18) {
          pdf.addPage();
          yPosition = drawHeader() + 8;
        }

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(...trainfitRed);
        pdf.text(`Día ${day}`, tableStartX, yPosition + 5);
        yPosition += 8;

        drawTableHeader();

        for (let index = 0; index < exercises.length; index++) {
          const exercise = exercises[index];
          const imgSrc = exercise.image_url || exercise.imageUrl;
          let imageBase64 = null;
          if (imgSrc) {
            try { imageBase64 = await getImageAsBase64(imgSrc); } catch { /* sin imagen */ }
          }

          if (yPosition + rowH > pageHeight - 18) {
            pdf.addPage();
            yPosition = drawHeader() + 8;
            drawTableHeader();
          }

          if (index % 2 === 0) {
            pdf.setFillColor(247, 247, 247);
            pdf.rect(tableStartX, yPosition, tableWidth, rowH, 'F');
          }
          pdf.setDrawColor(220, 220, 220);
          pdf.setLineWidth(0.2);
          pdf.line(tableStartX, yPosition + rowH, tableStartX + tableWidth, yPosition + rowH);

          let x = tableStartX;
          const midY = yPosition + rowH / 2;

          pdf.setFillColor(...trainfitRed);
          pdf.circle(x + colW[0] / 2, midY, 3.2, 'F');
          pdf.setTextColor(...trainfitWhite);
          pdf.setFontSize(7);
          pdf.setFont('helvetica', 'bold');
          pdf.text(String(index + 1), x + colW[0] / 2, midY + 1.2, { align: 'center' });
          x += colW[0];

          pdf.setTextColor(...trainfitBlack);
          pdf.setFont('helvetica', 'normal');
          if (imageBase64) {
            try {
              const pad = 2;
              const bW = colW[1] - pad * 2;
              const bH = rowH - pad * 2;
              const imgEl = new Image();
              imgEl.src = imageBase64;
              await new Promise((res) => { imgEl.onload = res; });
              const scale = Math.min(bW / (imgEl.naturalWidth || 1), bH / (imgEl.naturalHeight || 1));
              const iW = Math.max(1, (imgEl.naturalWidth || 1) * scale);
              const iH = Math.max(1, (imgEl.naturalHeight || 1) * scale);
              pdf.addImage(imgEl, 'JPEG', x + pad + (bW - iW) / 2, yPosition + pad + (bH - iH) / 2, iW, iH);
            } catch { /* sin imagen */ }
          }
          x += colW[1];

          const safeName = (exercise.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          pdf.setFontSize(8);
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(20, 20, 20);
          const nameLines = pdf.splitTextToSize(safeName, colW[2] - 4);
          const hasNotes = !!exercise.notes;
          const visibleName = Array.isArray(nameLines) ? nameLines.slice(0, hasNotes ? 1 : 2) : [nameLines];
          const nameStartY = hasNotes ? yPosition + 8 : midY - (visibleName.length - 1) * 2;
          visibleName.forEach((line, li) => pdf.text(line, x + 2, nameStartY + li * 4));
          if (hasNotes) {
            pdf.setFont('helvetica', 'italic');
            pdf.setFontSize(7);
            pdf.setTextColor(120, 120, 120);
            const safeNotes = String(exercise.notes).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const notesLines = pdf.splitTextToSize(safeNotes, colW[2] - 4);
            const visibleNotes = Array.isArray(notesLines) ? notesLines.slice(0, 2) : [notesLines];
            visibleNotes.forEach((line, li) => pdf.text(line, x + 2, nameStartY + 5 + li * 3.5));
          }
          x += colW[2];

          pdf.setFontSize(8);
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(20, 20, 20);
          pdf.text(String(exercise.sets ?? '-'), x + colW[3] / 2, midY + 1, { align: 'center' });
          x += colW[3];

          pdf.text(String(exercise.reps ?? '-'), x + colW[4] / 2, midY + 1, { align: 'center' });
          x += colW[4];

          pdf.text(exercise.rest ? `${exercise.rest}s` : '-', x + colW[5] / 2, midY + 1, { align: 'center' });
          x += colW[5];

          const rirVal = exercise.rir !== undefined && exercise.rir !== '' && exercise.rir !== null ? String(exercise.rir) : '-';
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(37, 99, 235);
          pdf.text(rirVal, x + colW[6] / 2, midY + 1, { align: 'center' });
          pdf.setTextColor(20, 20, 20);
          pdf.setFont('helvetica', 'normal');

          yPosition += rowH;
        }

        yPosition += 4;
      }

      const footerH = 12;
      const totalPages = pdf.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        pdf.setPage(p);
        const footerY = pageHeight - footerH;
        pdf.setFillColor(...trainfitBlack);
        pdf.rect(0, footerY, pageWidth, footerH, 'F');
        pdf.setTextColor(...trainfitWhite);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7);
        pdf.text('Trainfit · Tu entrenamiento a medida', pageWidth / 2, footerY + 8, { align: 'center' });
        pdf.text(`${p} / ${totalPages}`, pageWidth - 12, footerY + 8, { align: 'right' });
      }

      const fileName = `rutina-${(routine.name || 'rutina').replace(/\s+/g, '-').toLowerCase()}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error('Error downloading PDF:', error);
      alert('Error al generar el PDF. Por favor, inténtalo de nuevo.');
    } finally {
      setIsDownloading(false);
    }
  };

  const getYoutubeEmbedUrl = (url) => {
    if (!url) return null;
    
    // Extract video ID from various YouTube URL formats
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    
    return (match && match[2].length === 11)
      ? `https://www.youtube.com/embed/${match[2]}`
      : null;
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  if (!routine) {
    return <div className="error-message">Routine not found</div>;
  }

  // exercisesByDay y days ya están normalizados arriba

  return (
    <div className="routine-details">
      <div className="details-header">
        <button
          className="back-button"
          onClick={() => {
            const fromLibrary = (location.state && location.state.fromLibrary) || false;
            const folder = location.state && location.state.folder;
            if (fromLibrary) {
              navigate('/trainer/routines/library', { state: { folder } });
            } else if (location.key === 'default') {
              // Se entró directo a esta página (ej. link de un mail), no hay historial
              // de la app al cual volver con navigate(-1).
              if (isClientView) {
                navigate(`/client-dashboard/${clientId || user?.id}`);
              } else {
                navigate('/trainer-dashboard');
              }
            } else {
              navigate(-1);
            }
          }}
        >
          {((location.state && location.state.fromLibrary) ? '← Volver a la biblioteca' : '← Volver')}
        </button>
        <div className="header-title">
          <h1>{routine.name}</h1>
        </div>
        <div className="header-actions">
          <button
            className="action-btn download-btn"
            title="Descargar rutina en PDF"
            onClick={downloadPDF}
            disabled={isDownloading}
          >
            {isDownloading ? 'Generando...' : '📄 Descargar'}
          </button>
          {isTrainerView && (
            <>
              <button 
                className="action-btn edit-btn" 
                title="Editar rutina"
                onClick={handleEditRoutine}
              >
                ✏️ Editar
              </button>
              <button 
                className="action-btn delete-btn" 
                title="Eliminar rutina"
                onClick={handleDeleteRoutine}
              >
                🗑️ Eliminar
              </button>
            </>
          )}
        </div>
      </div>
      
      <div className="routine-meta-info">
        <div className="meta-item">
          <span className="meta-label">Duración:</span>
          <span className="meta-value">{routine.duration || 4} semanas</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Objetivo:</span>
          <span className="meta-value">{routine.goal || 'No especificado'}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Nivel:</span>
          <span className="meta-value">{routine.level || 'Intermedio'}</span>
        </div>
      </div>
      
      <div className="routine-description">
        <p>{routine.description}</p>
      </div>
      
      <div className="days-tabs">
        {days.map(day => (
          <button 
            key={day}
            className={`day-tab ${activeDay === day ? 'active' : ''}`}
            onClick={() => handleDayChange(day)}
          >
            Día {day}
          </button>
        ))}
      </div>
      
      <div className="day-exercises">
        <h2>Ejercicios - Día {activeDay}</h2>
        
        {!exercisesByDay[activeDay] || exercisesByDay[activeDay].length === 0 ? (
          <p className="no-exercises">No hay ejercicios para este día</p>
        ) : (
          <div className="exercises-list">
            {exercisesByDay[activeDay].map((exercise, index) => (
              <div 
                key={index} 
                className="exercise-item"
                onClick={() => handleExerciseClick(exercise)}
              >
                <div className="exercise-number">{index + 1}</div>
                {(exercise.image_url || exercise.imageUrl) && (
                  <img
                    className="exercise-thumbnail"
                    src={exercise.image_url || exercise.imageUrl}
                    alt={exercise.name}
                  />
                )}
                <div className="exercise-content">
                  <h3>{exercise.name}</h3>
                  <div className="exercise-details">
                    <span className="exercise-sets">{exercise.sets} series</span>
                    <span className="exercise-reps">{exercise.reps} repeticiones</span>
                    {exercise.rest && <span className="exercise-rest">{exercise.rest}s descanso</span>}
                  </div>
                  <p className="exercise-notes">{exercise.notes}</p>
                </div>
                <div className="exercise-actions">
                  <button className="view-details-btn">Ver detalles</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {selectedExercise && (
        <div className="exercise-details-overlay">
          <div className="exercise-details">
            <button 
              className="close-details-btn"
              onClick={handleCloseDetails}
            >
              ✕
            </button>
            
            <h2>{selectedExercise.name}</h2>

            {(selectedExercise.image_url || selectedExercise.imageUrl) && (
              <img
                className="exercise-detail-image"
                src={selectedExercise.image_url || selectedExercise.imageUrl}
                alt={selectedExercise.name}
              />
            )}

            {selectedExercise.videoUrl && (
              <div className="video-container">
                <iframe
                  src={getYoutubeEmbedUrl(selectedExercise.videoUrl)}
                  title={selectedExercise.name}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              </div>
            )}
            
            <div className="exercise-instructions">
              <h3>Instrucciones</h3>
              <p>{selectedExercise.instructions || 'No hay instrucciones disponibles para este ejercicio.'}</p>
            </div>
            
            <div className="exercise-prescription">
              <h3>Prescripción</h3>
              <div className="prescription-details">
                <div className="prescription-item">
                  <span className="prescription-label">Series:</span>
                  <span className="prescription-value">{selectedExercise.sets}</span>
                </div>
                <div className="prescription-item">
                  <span className="prescription-label">Repeticiones:</span>
                  <span className="prescription-value">{selectedExercise.reps}</span>
                </div>
                {selectedExercise.rest && (
                  <div className="prescription-item">
                    <span className="prescription-label">Descanso:</span>
                    <span className="prescription-value">{selectedExercise.rest} segundos</span>
                  </div>
                )}
                {selectedExercise.tempo && (
                  <div className="prescription-item">
                    <span className="prescription-label">Tempo:</span>
                    <span className="prescription-value">{selectedExercise.tempo}</span>
                  </div>
                )}
              </div>
            </div>
            
            {selectedExercise.notes && (
              <div className="exercise-notes-section">
                <h3>Notas</h3>
                <p>{selectedExercise.notes}</p>
              </div>
            )}
            
            <div className="record-progress-section">
              {isClientView && (
                <button
                  className="record-progress-btn"
                  onClick={() => navigate(`/client-dashboard/${clientId || user?.id}?openRoutine=${routineId}`)}
                >
                  Registrar progreso
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoutineDetails;