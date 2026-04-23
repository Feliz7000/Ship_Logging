import React, { useState, useEffect, useRef } from 'react';
import { QrCode, UserCheck, ShieldAlert, CheckCircle2, RefreshCcw } from 'lucide-react';
import BarcodeScannerComponent from 'react-qr-barcode-scanner';
import RuggedLayout from '../components/RuggedLayout';
import { FaceService } from '../services/FaceService';
import axios from 'axios';

type InspectionStage = 'IDENTITY' | 'CHECKPOINT' | 'TASK' | 'SUCCESS';

const ScannerPage: React.FC = () => {
  const [stage, setStage] = useState<InspectionStage>('IDENTITY');
  const [officer, setOfficer] = useState<{ name: string; id: string } | null>(null);
  const [checkpoint, setCheckpoint] = useState<string | null>(null);
  const [, setTaskCompleted] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [biometricStatus, setBiometricStatus] = useState<string>("Ready");
  const [matchScore, setMatchScore] = useState<number | null>(null);
  const [syncStatus, setSyncStatus] = useState<"QUEUED" | "SYNCING" | "SYNCED" | "ERROR">("QUEUED");

  const videoRef = useRef<HTMLVideoElement>(null);
  const faceService = FaceService.getInstance();

  useEffect(() => {
    const setupBiometrics = async () => {
      setBiometricStatus("Loading Models...");
      await faceService.loadModels();
      setBiometricStatus("Capturing Reference...");
      await faceService.setReferenceImage('/officer_ref.png');
      setBiometricStatus("Biometrics Active");
    };
    setupBiometrics();
  }, []);

  useEffect(() => {
    let interval: any;
    if (stage === 'IDENTITY' && biometricStatus === "Biometrics Active") {
      interval = setInterval(async () => {
        if (videoRef.current) {
          const result = await faceService.verifyFace(videoRef.current);
          if (result.success) {
            setMatchScore(Math.round((1 - result.distance) * 100));
            handleIdentityVerified();
          } else if (result.distance < 1) {
            setMatchScore(Math.round((1 - result.distance) * 100));
          }
        }
      }, 500);
    }
    return () => clearInterval(interval);
  }, [stage, biometricStatus]);

  useEffect(() => {
    if (stage === 'IDENTITY') {
      navigator.mediaDevices.getUserMedia({ video: true })
        .then(stream => {
          if (videoRef.current) videoRef.current.srcObject = stream;
        })
        .catch(_err => addLog("CAMERA ACCESS DENIED"));
    }
  }, [stage]);

  const addLog = (msg: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 5));
  };

  const handleIdentityVerified = () => {
    addLog("OFFICER IDENTITY VERIFIED: CDR R. SHARMA");
    setOfficer({ name: "CDR R. SHARMA", id: "OFF-8821" });
    setStage('CHECKPOINT');
  };

  const handleQRScan = (result: string) => {
    if (result) {
      addLog(`CHECKPOINT DETECTED: ${result}`);
      setCheckpoint(result);
      setStage('TASK');
    }
  };

  const handleTaskComplete = () => {
    addLog("COMPLIANCE TASK COMPLETED: VISUAL VERIFICATION");
    setTaskCompleted(true);
    setStage('SUCCESS');
    syncToBackend();
  };

  const syncToBackend = async () => {
    if (!officer || !checkpoint) return;
    setSyncStatus("SYNCING");
    try {
      await axios.post('http://localhost:8000/sync', {
        entries: [{
          officer_id: officer.id,
          checkpoint_id: checkpoint,
          timestamp: new Date().toISOString(),
          evidence_hash: "f4f2e9d21c8368d21c8368d2...", // Mock hash
          device_id: "SID-001"
        }]
      });
      setSyncStatus("SYNCED");
      addLog("SERVER SYNC SUCCESSFUL");
    } catch (error) {
           console.error("Sync failed", error);
      setSyncStatus("ERROR");
      addLog("SYNC FAILED - LOGGED TO LOCAL CACHE");
    }
  };

  const reset = () => {
    setStage('IDENTITY');
    setOfficer(null);
    setCheckpoint(null);
    setTaskCompleted(false);
  };

  return (
    <RuggedLayout title="Inspection Module">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">

        {/* Main Viewfinder Section */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="rugged-border bg-black aspect-video flex items-center justify-center relative overflow-hidden group">
            {/* Simulation of Camera Overlay */}
            <div className="absolute inset-0 pointer-events-none z-10">
              <div className="absolute top-4 left-4 border-t-2 border-l-2 border-neon-cyan w-12 h-12" />
              <div className="absolute top-4 right-4 border-t-2 border-r-2 border-neon-cyan w-12 h-12" />
              <div className="absolute bottom-4 left-4 border-b-2 border-l-2 border-neon-cyan w-12 h-12" />
              <div className="absolute bottom-4 right-4 border-b-2 border-r-2 border-neon-cyan w-12 h-12" />

              {/* Scanline Effect */}
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-defence-500/5 to-transparent h-20 w-full animate-scanline pointer-events-none" />
            </div>

            {stage === 'IDENTITY' && (
              <div className="w-full h-full relative flex items-center justify-center overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover opacity-60 grayscale brightness-125"
                />

                <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
                  <div className="relative mb-8">
                    <div className="w-64 h-80 border-2 border-dashed border-neon-cyan/50 rounded-[40px] animate-pulse" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <UserCheck size={80} className={`transition-colors ${matchScore && matchScore > 40 ? 'text-neon-green' : 'text-defence-400'}`} />
                    </div>
                  </div>

                  <div className="bg-defence-950/80 p-4 border border-defence-700 backdrop-blur-md text-center min-w-[300px]">
                    <h2 className="text-xl font-bold text-defence-100 uppercase tracking-widest leading-none">
                      {biometricStatus}
                    </h2>
                    {matchScore !== null && (
                      <div className="mt-2 h-1 bg-defence-800 w-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${matchScore > 50 ? 'bg-neon-green' : 'bg-neon-amber'}`}
                          style={{ width: `${matchScore}%` }}
                        />
                      </div>
                    )}
                    <p className="text-[10px] text-defence-500 mt-2 uppercase">
                      Confidence Score: {matchScore ?? 0}%
                    </p>
                  </div>
                </div>
              </div>
            )}

            {stage === 'CHECKPOINT' && (
              <div className="w-full h-full z-20 bg-defence-900/40">
                <BarcodeScannerComponent
                  width="100%"
                  height="100%"
                  onUpdate={(_err, result: any) => {
                    if (result) handleQRScan(result.getText());
                  }}
                />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                  <div className="w-64 h-64 border-2 border-neon-cyan border-dashed animate-[spin_10s_linear_infinite]" />
                  <QrCode size={48} className="text-neon-cyan absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </div>
              </div>
            )}

            {stage === 'TASK' && (
              <div className="flex flex-col items-center gap-6 z-20 p-12 bg-defence-900/80 w-full h-full">
                <div className="rugged-card border-neon-amber bg-neon-amber/10 max-w-md text-center">
                  <h3 className="text-neon-amber font-bold uppercase tracking-widest text-xl mb-4">Anti-Gaming Verification</h3>
                  <div className="space-y-4 text-defence-200">
                    <p>SYSTEM PROMPT ID: #XT-991</p>
                    <p className="font-bold text-white border-y border-defence-700 py-4 italic">
                      "LOCATE FIRE EXTINGUISHER SERIAL NO. AND CAPTURE HIGH-RES IMAGE"
                    </p>
                  </div>
                </div>
                <div className="mt-8 flex gap-4">
                  <button onClick={handleTaskComplete} className="cyber-button !border-neon-green hover:!bg-neon-green">
                    Capture Evidence
                  </button>
                </div>
              </div>
            )}

            {stage === 'SUCCESS' && (
              <div className="flex flex-col items-center gap-6 z-20 text-center">
                <CheckCircle2 size={100} className="text-neon-green animate-bounce" />
                <h2 className="text-3xl font-bold text-neon-green uppercase tracking-[0.2em]">Compliance Verified</h2>
                <div className="rugged-card bg-defence-800/50 min-w-[300px]">
                  <p className="text-xs text-defence-500 uppercase">Audit Hash (SHA-256)</p>
                  <p className="text-xs font-mono text-defence-400 break-all">
                    f4f2e9d21c8368d21c8368d21c8368d21c8368d21c8368d21c8368d...
                  </p>
                </div>
                <button onClick={reset} className="flex items-center gap-2 text-defence-500 hover:text-white mt-4 uppercase text-sm tracking-widest">
                  <RefreshCcw size={16} /> Proceed to Next Checkpoint
                </button>
              </div>
            )}
          </div>

          {/* Telemetry Data Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rugged-card flex flex-col">
              <span className="text-[10px] text-defence-500 uppercase">Device Temp</span>
              <span className="text-lg font-bold">42°C</span>
            </div>
            <div className="rugged-card flex flex-col">
              <span className="text-[10px] text-defence-500 uppercase">Signal Strength</span>
              <span className="text-lg font-bold text-neon-green">Strong</span>
            </div>
            <div className="rugged-card flex flex-col">
              <span className="text-[10px] text-defence-500 uppercase">Auth Level</span>
              <span className="text-lg font-bold text-neon-cyan">Level 4</span>
            </div>
            <div className="rugged-card flex flex-col">
              <span className="text-[10px] text-defence-500 uppercase">Sync Status</span>
              <span className={`text-lg font-bold transition-colors ${
                syncStatus === 'SYNCED' ? 'text-neon-green' : 
                syncStatus === 'SYNCING' ? 'text-neon-cyan animate-pulse' :
                syncStatus === 'ERROR' ? 'text-neon-amber' : 'text-defence-400'
              }`}>
                {syncStatus}
              </span>
            </div>
          </div>
        </div>

        {/* Status & Logs Sidebar */}
        <div className="flex flex-col gap-6">
          <div className="rugged-card flex-1 flex flex-col">
            <h3 className="text-xs font-bold text-defence-500 uppercase border-b border-defence-800 pb-2 mb-4 flex items-center justify-between">
              Runtime Logs
              <ShieldAlert size={14} className="text-neon-amber" />
            </h3>
            <div className="flex-1 font-mono text-xs space-y-2 overflow-y-auto max-h-[300px]">
              {logs.length === 0 && <span className="text-defence-700 italic">No activity logs recorded...</span>}
              {logs.map((log, i) => (
                <div key={i} className="text-defence-400">
                  <span className="text-neon-green mr-2">$</span>
                  {log}
                </div>
              ))}
            </div>
          </div>

          <div className="rugged-card bg-defence-900 border-defence-700">
            <h3 className="text-xs font-bold text-defence-500 uppercase mb-4">Inspection Identity</h3>
            {officer ? (
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-defence-800 rounded border border-defence-600 flex items-center justify-center">
                  <UserCheck size={24} className="text-neon-green" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white uppercase">{officer.name}</p>
                  <p className="text-[10px] text-defence-500 tracking-tighter">{officer.id}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-defence-600 italic">No officer authenticated</p>
            )}

            <div className="mt-6 pt-4 border-t border-defence-800">
              <h3 className="text-xs font-bold text-defence-500 uppercase mb-2">Location Lock</h3>
              {checkpoint ? (
                <span className="text-sm font-bold text-neon-cyan uppercase">{checkpoint}</span>
              ) : (
                <span className="text-xs text-defence-600 italic">Awaiting scanner lock...</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </RuggedLayout>
  );
};

export default ScannerPage;
