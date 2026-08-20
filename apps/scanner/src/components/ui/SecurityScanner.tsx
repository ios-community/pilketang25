'use client';

import { type IScannerError, Scanner } from '@yudiel/react-qr-scanner';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import api from '../../lib/axios';
import { useVotingStore } from '../../store/useVotingStore';
import { Avatar, AvatarFallback, AvatarImage } from './avatar';

interface DetectedBarcode {
  rawValue: string;
}

const SecurityScanner = () => {
  const router = useRouter();
  const {
    votingToken,
    setSession,
    clearSession,
    setLoading,
    setError,
    isLoading,
    error,
    pendingSession,
    setPendingSession,
  } = useVotingStore();
  const [scanResult, setScanResult] = useState<{
    nim: string;
    name: string;
    profile_picture: string;
    token: string;
    status: string;
    timestamp: string;
  } | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [logs, setLogs] = useState<Array<{ id: number; text: string }>>([
    { id: 0, text: 'System initialized' },
    { id: 1, text: 'Camera loaded' },
  ]);
  const isProcessing = useRef(false);
  const logId = useRef(2);

  useEffect(() => {
    if (votingToken) router.replace('/voting');
  }, [votingToken, router]);

  const addLog = (message: string) => {
    const time = new Date().toLocaleTimeString('en-GB', { hour12: false });
    const id = logId.current;
    logId.current += 1;
    setLogs((prev) => [{ id, text: `[${time}] ${message}` }, ...prev].slice(0, 8));
  };

  const handleScan = async (detectedCodes: DetectedBarcode[]) => {
    if (isProcessing.current) return;
    if (detectedCodes && detectedCodes.length > 0 && !isLoading && !isRedirecting) {
      const rawValue = detectedCodes[0].rawValue;
      if (rawValue) {
        let parsedData: unknown;
        try {
          parsedData = JSON.parse(rawValue);
        } catch {
          return;
        }
        if (!Array.isArray(parsedData) || parsedData.length < 3) return;
        const [extractedNIM, extractedName, extractedToken, extractedProfilePicture] = parsedData;
        isProcessing.current = true;
        setLoading(true);
        setError(null);
        setScanResult(null);
        addLog(`Raw Data detected. Analyzing...`);
        addLog(`Identity: ${extractedNIM}`);
        addLog('Verifying with Gate Protocol...');
        try {
          const response = await api.post('/voting/validate-qr', { qr_token: extractedToken });
          const { voting_token, candidates, expires_in } = response.data.result;
          const expiresAt = Date.now() + (expires_in || 120) * 1000;
          setPendingSession({ voting_token, candidates, expiresAt });
          const user = {
            nim: extractedNIM,
            name: extractedName,
            profile_picture: extractedProfilePicture,
            token: extractedToken,
            status: 'VERIFIED',
            timestamp: new Date().toLocaleString(),
          };
          setScanResult(user);
          addLog(`ACCESS GRANTED: ${user.name}`);
          addLog('Waiting for coordinator confirmation...');
          setAwaitingConfirmation(true);
          setLoading(false);
        } catch (err: unknown) {
          const errorResponse = err as {
            response?: { data?: { errors?: string[]; message?: string } };
          };
          const errorMsg =
            errorResponse.response?.data?.errors?.[0] ||
            errorResponse.response?.data?.message ||
            'Connection Error';
          setError(errorMsg);
          addLog(`[ERROR] ${errorMsg.toUpperCase()}`);
          addLog('Resetting scanner...');
          setTimeout(() => {
            isProcessing.current = false;
            setLoading(false);
            clearSession();
          }, 3000);
        }
      }
    }
  };

  const handleConfirmIdentity = () => {
    if (!pendingSession) return;
    setSession(pendingSession.voting_token, pendingSession.candidates, pendingSession.expiresAt);
    setAwaitingConfirmation(false);
    setIsRedirecting(true);
    addLog('Identity confirmed by coordinator');
    addLog('Syncing session data...');
    addLog('Redirecting to voting booth...');
    setTimeout(() => {
      router.push('/voting');
    }, 2500);
  };

  const handleRejectIdentity = () => {
    addLog('[REJECTED] Identity rejected');
    addLog('Resetting scanner...');
    setAwaitingConfirmation(false);
    setScanResult(null);
    setPendingSession(null);
    clearSession();
    setTimeout(() => {
      isProcessing.current = false;
    }, 1000);
  };

  const handleError = (error: IScannerError) => {
    const errorMessage = `[CAM_ERROR] ${error.message || 'Check hardware/permissions'}`;
    addLog(errorMessage);
    setError('Camera Error. Please check permissions and refresh.');
    console.error(error);
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-8">
      <div className="flex justify-between items-end mb-4 border-b-2 border-black pb-2">
        <div>
          <h1 className="font-roster text-3xl md:text-4xl text-black">GATE_CONTROL</h1>
          <p className="font-mono text-xs md:text-sm text-gray-600 uppercase">
            PEMIKET SECURITY PROTOCOL / INFORMATIKA 2026
          </p>
        </div>
        <div className="flex gap-4 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`w-3 h-3 rounded-full ${isRedirecting ? 'bg-blue-500 animate-ping' : awaitingConfirmation ? 'bg-yellow-500 animate-pulse' : isLoading ? 'bg-yellow-500 animate-pulse' : error ? 'bg-red-500' : 'bg-green-500'}`}
            ></span>
            <span>
              {isRedirecting
                ? 'REDIRECTING...'
                : awaitingConfirmation
                  ? 'AWAITING CONFIRMATION'
                  : isLoading
                    ? 'PROCESSING...'
                    : error
                      ? 'ERROR'
                      : 'SYSTEM READY'}
            </span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[500px] lg:h-[600px]">
        <div className="lg:col-span-2 relative bg-black border-4 border-black rounded-lg shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden flex flex-col">
          <div className="bg-gray-900 text-green-500 px-4 py-2 font-mono text-xs flex justify-between items-center border-b border-gray-700 z-20">
            <span>CAM_SOURCE: WEBCAM_INTERNAL</span>
            <span className="border border-green-500 px-2 rounded text-[10px]">HD_720p</span>
          </div>
          <div className="relative flex-1 bg-gray-800 w-full h-full overflow-hidden">
            <Scanner
              onScan={handleScan}
              onError={handleError}
              scanDelay={500}
              components={{ finder: false }}
              styles={{
                container: { width: '100%', height: '100%' },
                video: { objectFit: 'cover', width: '100%', height: '100%' },
              }}
            />
            <div className="absolute inset-0 pointer-events-none">
              <div className="w-full h-full opacity-20 bg-[linear-gradient(rgba(0,255,0,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,0,0.1)_1px,transparent_1px)] bg-[size:40px_40px]"></div>
              <div className="absolute top-4 left-4 w-16 h-16 border-l-4 border-t-4 border-white/50"></div>
              <div className="absolute top-4 right-4 w-16 h-16 border-r-4 border-t-4 border-white/50"></div>
              <div className="absolute bottom-4 left-4 w-16 h-16 border-l-4 border-b-4 border-white/50"></div>
              <div className="absolute bottom-4 right-4 w-16 h-16 border-r-4 border-b-4 border-white/50"></div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 border-2 border-white/30 rounded-lg">
                {!isLoading && !isRedirecting && !error && (
                  <motion.div
                    className="w-full h-1 bg-red-500 shadow-[0_0_15px_red]"
                    animate={{ y: [0, 250, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                  />
                )}
              </div>
              {(isLoading || isRedirecting || awaitingConfirmation || error) && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 text-center p-4">
                  {isRedirecting ? (
                    <div>
                      <div className="text-blue-400 font-mono text-xl animate-pulse">
                        INITIATING VOTING SEQUENCE...
                      </div>
                      <div className="w-64 h-2 bg-gray-700 rounded overflow-hidden">
                        <motion.div
                          className="h-full bg-blue-500"
                          initial={{ width: 0 }}
                          animate={{ width: '100%' }}
                          transition={{ duration: 3 }}
                        />
                      </div>
                    </div>
                  ) : awaitingConfirmation ? (
                    <div className="flex flex-col items-center gap-3">
                      <div className="text-yellow-400 font-mono text-xl animate-pulse">
                        IDENTITY VERIFIED
                      </div>
                      <div className="text-white font-mono text-sm">Waiting for coordinator...</div>
                      <div className="flex gap-2 mt-2">
                        <span className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce"></span>
                        <span
                          className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce"
                          style={{ animationDelay: '0.1s' }}
                        ></span>
                        <span
                          className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce"
                          style={{ animationDelay: '0.2s' }}
                        ></span>
                      </div>
                    </div>
                  ) : isLoading ? (
                    <div className="text-white font-mono text-xl animate-pulse">ANALYZING...</div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="text-red-500 font-mono text-xl">ACCESS DENIED</div>
                      <p className="text-red-400 font-mono text-sm max-w-sm">{error}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="lg:col-span-1 flex flex-col gap-4">
          <div className="flex-1 bg-white border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col relative overflow-hidden">
            <div
              className={`h-2 w-full ${isRedirecting ? 'bg-blue-500' : error ? 'bg-red-500' : 'bg-magenta'}`}
            ></div>
            <div className="p-4 flex flex-col h-full">
              <h2 className="font-bold font-retro text-xl mb-4 text-black border-b-2 border-black pb-1 uppercase tracking-tighter flex justify-between items-center">
                IDENTITY_CHECK
                <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
              </h2>
              <div className="flex-1 flex flex-col">
                <AnimatePresence mode="wait">
                  {scanResult ? (
                    <motion.div
                      key="result"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="flex flex-col items-center justify-between h-full py-2 px-2"
                    >
                      <div className="relative group">
                        <div className="w-28 h-28 bg-black border-4 border-black rounded-full overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] relative z-10">
                          <Avatar className="w-full h-full rounded-none">
                            <AvatarImage
                              src={scanResult.profile_picture || ''}
                              alt={scanResult.name}
                              className="object-cover transition-all duration-300"
                            />
                            <AvatarFallback className="bg-[#92c3dd] font-retro text-4xl text-black">
                              {scanResult.name.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                        </div>
                        <div className="absolute -bottom-2 -right-2 bg-green-500 border-2 border-black px-2 py-0.5 text-[10px] font-bold text-white uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] z-20 rotate-3">
                          VERIFIED
                        </div>
                      </div>
                      <div className="text-center w-full space-y-3 my-4">
                        <div className="space-y-0">
                          <p className="text-gray-500 text-[10px] font-mono uppercase tracking-[0.2em]">
                            Full_Name
                          </p>
                          <p className="text-lg font-bold text-black uppercase leading-tight break-words">
                            {scanResult.name}
                          </p>
                        </div>
                        <div className="space-y-0">
                          <p className="text-gray-500 text-[10px] font-mono uppercase tracking-[0.2em]">
                            Registry_ID
                          </p>
                          <p className="text-2xl text-magenta font-retro tabular-nums">
                            {scanResult.nim}
                          </p>
                        </div>
                      </div>
                      <div className="w-full text-center pt-2">
                        {isRedirecting ? (
                          <div className="bg-blue-100 border-2 border-blue-500 text-blue-800 py-3 font-mono text-[10px] rounded animate-pulse uppercase">
                            Syncing Voting Booth...
                          </div>
                        ) : awaitingConfirmation ? (
                          <div className="flex flex-col gap-4">
                            <div className="bg-yellow-100 border-2 border-yellow-500 text-yellow-800 py-1.5 px-2 font-mono text-[9px] rounded uppercase font-bold">
                              Awaiting Coordinator Confirmation
                            </div>
                            <div className="flex gap-2 px-2">
                              <button
                                type="button"
                                onClick={handleRejectIdentity}
                                className="relative flex-1 h-12 cursor-pointer group"
                              >
                                <div className="absolute inset-0 bg-black rounded-sm"></div>
                                <div className="absolute inset-0 bg-red-500 z-10 -translate-x-1.5 -translate-y-1.5 rounded-sm flex items-center justify-center border-4 border-black transition-transform group-hover:translate-x-0 group-hover:translate-y-0 active:translate-x-0 active:translate-y-0">
                                  <span className="text-white font-bold font-retro text-sm uppercase">
                                    REJECT
                                  </span>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={handleConfirmIdentity}
                                className="relative flex-1 h-12 cursor-pointer group"
                              >
                                <div className="absolute inset-0 bg-black rounded-sm"></div>
                                <div className="absolute inset-0 bg-green-500 z-10 -translate-x-1.5 -translate-y-1.5 rounded-sm flex items-center justify-center border-4 border-black transition-transform group-hover:translate-x-0 group-hover:translate-y-0 active:translate-x-0 active:translate-y-0">
                                  <span className="text-white font-bold font-retro text-sm uppercase">
                                    CONFIRM
                                  </span>
                                </div>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-green-50 border-2 border-green-600 text-green-700 py-2 font-bold text-[10px] font-mono uppercase rounded">
                            Verified
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="waiting"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="h-full flex flex-col items-center justify-center text-center p-4"
                    >
                      {error ? (
                        <div className="text-red-500">
                          <div className="text-4xl mb-2">X</div>
                          <p className="font-mono text-xs uppercase font-bold">{error}</p>
                        </div>
                      ) : (
                        <div className="text-gray-300">
                          <div className="w-16 h-16 border-4 border-dashed border-gray-200 rounded-full flex items-center justify-center mb-4">
                            <div className="w-8 h-8 bg-gray-100 rounded-full"></div>
                          </div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.3em] animate-pulse">
                            Scanning Identity...
                          </p>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
          <div className="h-44 bg-black p-3 font-mono text-[10px] border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
            <div className="text-green-500 mb-2 border-b border-gray-800 pb-1 font-bold flex justify-between uppercase">
              <span>{'>>>>'} SYSTEM_LOGS.txt</span>
              <span className="animate-pulse">_</span>
            </div>
            <div className="flex flex-col gap-1 overflow-y-auto h-28">
              {logs.map((log, i) => (
                <div
                  key={log.id}
                  className={`${i === 0 ? 'text-white font-bold' : 'text-gray-500'} ${log.text.startsWith('[ERROR]') ? 'text-red-400' : ''}`}
                >
                  {log.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SecurityScanner;
