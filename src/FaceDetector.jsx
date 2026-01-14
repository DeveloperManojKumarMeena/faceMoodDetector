import React, { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";
import "./FaceDetector.css";

const FaceDetector = () => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [expressions, setExpressions] = useState(null);
  const intervalRef = useRef(null);

  // MODELS को direct public/models folder से load करना
  const loadModels = async () => {
    const MODEL_PATH = "/models";   // ← Direct public folder se load

    Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_PATH),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_PATH),
      faceapi.nets.faceExpressionNet.loadFromUri(MODEL_PATH),
    ]).then(startVideo);
  };

  // CAMERA ON करो
  const startVideo = () => {
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((stream) => {
        videoRef.current.srcObject = stream;
      })
      .catch((err) => console.error("Camera error:", err));
  };

  // FACE DETECTION
  const handleVideoOnPlay = () => {
    // clear any existing interval
    if (intervalRef.current) clearInterval(intervalRef.current);

    intervalRef.current = setInterval(async () => {
      if (!videoRef.current || !canvasRef.current) return;

      const detections = await faceapi
        .detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceExpressions();

      const canvas = canvasRef.current;
      const displaySize = {
        width: videoRef.current.videoWidth,
        height: videoRef.current.videoHeight,
      };

      // ensure canvas matches video size
      canvas.width = displaySize.width;
      canvas.height = displaySize.height;

      faceapi.matchDimensions(canvas, displaySize);

      const resized = faceapi.resizeResults(detections, displaySize);

      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      faceapi.draw.drawDetections(canvas, resized);
      faceapi.draw.drawFaceLandmarks(canvas, resized);
      faceapi.draw.drawFaceExpressions(canvas, resized);

      // Update expressions state using the first detected face (if any)
      if (detections.length > 0 && detections[0].expressions) {
        setExpressions(detections[0].expressions);
      } else {
        setExpressions(null);
      }
    }, 100);
  };

  useEffect(() => {
    loadModels();

    return () => {
      // cleanup interval
      if (intervalRef.current) clearInterval(intervalRef.current);
      // stop camera if active
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach((t) => t.stop());
      }
    };
  }, []);

  const expressionEntries = expressions
    ? Object.entries(expressions).sort((a, b) => b[1] - a[1])
    : [];

  return (
    <div className="face-detector-wrapper">
      <div className="card video-card">
        <div className="card-title">Camera</div>
        <div className="video-wrap">
          <video
            className="face-video"
            ref={videoRef}
            onPlay={handleVideoOnPlay}
            autoPlay
            muted
          />
          <canvas className="face-canvas" ref={canvasRef} />
        </div>
      </div>

      <div className="card expressions-card">
        <div className="card-title">Expressions</div>
        <div className="expressions-list">
          {expressionEntries.length === 0 && <div className="no-face">No face detected</div>}
          {expressionEntries.map(([name, prob]) => (
            <div className="expression-row" key={name}>
              <div className="expression-name">{name}</div>
              <div className="expression-value">{(prob * 100).toFixed(1)}%</div>
              <div className="expression-bar"><div style={{ width: `${prob * 100}%` }} /></div>
            </div>
            
          ))}
        </div>
      </div>
    </div>
  );
};

export default FaceDetector;
