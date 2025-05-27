import { Mic, Square, Loader2, AlertCircle } from 'lucide-react';
import { useSpeechRTC } from '../hooks/useSpeechRTC';
import { useSpeechStore } from '../store/useSpeechStore';

export const MicButton = () => {
    const { active, isConnecting, error, startRecording, stopRecording } = useSpeechRTC();
    const { isConnected, isRecording } = useSpeechStore();

    const getButtonText = () => {
        if (isConnecting) return 'Connecting...';
        if (active && isRecording) return 'Stop Recording';
        if (active && isConnected) return 'Connected';
        return 'Start Recording';
    };

    const getButtonIcon = () => {
        if (isConnecting) return <Loader2 className="animate-spin" />;
        if (error) return <AlertCircle />;
        if (active) return <Square />;
        return <Mic />;
    };

    const getButtonClass = () => {
        let baseClass = 'mic-button';

        if (error) {
            return `${baseClass} error`;
        }
        if (active && isRecording) {
            return `${baseClass} recording`;
        }
        if (active && isConnected) {
            return `${baseClass} connected`;
        }
        return baseClass;
    };

    return (
        <div className="mic-button-container">
            <button
                onClick={active ? stopRecording : startRecording}
                disabled={isConnecting}
                className={getButtonClass()}
            >
                {getButtonIcon()}
                {getButtonText()}
            </button>

            {/* 상태 표시 */}
            {isRecording && (
                <div className="mic-status">
                    <div className="status-dot recording"></div>
                    Recording...
                </div>
            )}

            {/* 에러 메시지 */}
            {error && (
                <div className="error-message">
                    <div className="error-header">
                        <AlertCircle />
                        <span>Error:</span>
                    </div>
                    <p>{error}</p>
                </div>
            )}

            {/* 연결 상태 */}
            {!error && (
                <div className="status-indicators">
                    <div className="mic-status">
                        <div className={`status-dot ${isConnected ? 'connected' : ''}`}></div>
                        <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
                    </div>

                    {active && (
                        <div className="mic-status">
                            <div className={`status-dot ${isRecording ? 'recording' : ''}`}></div>
                            <span>{isRecording ? 'Recording' : 'Paused'}</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};