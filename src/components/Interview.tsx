import { MicButton } from './MicButton';
import { useSpeechStore } from '../store/useSpeechStore';
import { useRef, useEffect, useState } from 'react';
import { Download, Copy, Trash2, Clock, MessageSquare, Zap } from 'lucide-react';
import './Interview.css';

export const Interview = () => {
    const {
        transcript,
        interim,
        transcriptItems,
        totalTranscripts,
        averageLatency,
        startTime,
        clearTranscripts,
        exportAsText,
        exportAsJson
    } = useSpeechStore();

    const boxRef = useRef<HTMLDivElement>(null);
    const [elapsedTime, setElapsedTime] = useState('00:00');

    // 새 텍스트가 들어올 때마다 맨 아래로 스크롤
    useEffect(() => {
        if (boxRef.current) {
            boxRef.current.scrollTo({
                top: boxRef.current.scrollHeight,
                behavior: 'smooth'
            });
        }
    }, [transcript, interim]);

    // 경과 시간 업데이트
    useEffect(() => {
        const timer = setInterval(() => {
            if (startTime) {
                const elapsed = Math.floor((Date.now() - startTime.getTime()) / 1000);
                const minutes = Math.floor(elapsed / 60);
                const seconds = elapsed % 60;
                setElapsedTime(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
            } else {
                setElapsedTime('00:00');
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [startTime]);

    // 텍스트 복사 함수
    const copyToClipboard = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            console.log('Text copied to clipboard');
        } catch (err) {
            console.error('Failed to copy text:', err);
        }
    };

    // 파일 다운로드 함수
    const downloadFile = (content: string, filename: string, contentType: string) => {
        const blob = new Blob([content], { type: contentType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // 내보내기 함수들
    const handleExportText = () => {
        const content = exportAsText();
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        downloadFile(content, `transcription_${timestamp}.txt`, 'text/plain');
    };

    const handleExportJson = () => {
        const content = JSON.stringify(exportAsJson(), null, 2);
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        downloadFile(content, `transcription_${timestamp}.json`, 'application/json');
    };

    return (
        <div className="interview-container">
            {/* 헤더 */}
            <div className="interview-header">
                <h1 className="interview-title">
                    🎤 실시간 음성 전사
                </h1>
                <p className="interview-subtitle">
                    OpenAI GPT-4o Transcribe를 사용한 고성능 실시간 전사 시스템
                </p>
            </div>

            {/* 통계 카드들 */}
            <div className="stats-grid">
                <div className="stat-card blue">
                    <div className="stat-content">
                        <Clock className="stat-icon" />
                        <div>
                            <div className="stat-value">{elapsedTime}</div>
                            <div className="stat-label">녹음 시간</div>
                        </div>
                    </div>
                </div>

                <div className="stat-card green">
                    <div className="stat-content">
                        <MessageSquare className="stat-icon" />
                        <div>
                            <div className="stat-value">{totalTranscripts}</div>
                            <div className="stat-label">전사된 문장</div>
                        </div>
                    </div>
                </div>

                <div className="stat-card purple">
                    <div className="stat-content">
                        <Zap className="stat-icon" />
                        <div>
                            <div className="stat-value">{averageLatency}ms</div>
                            <div className="stat-label">평균 지연시간</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 마이크 버튼 */}
            <div className="mic-section">
                <MicButton />
            </div>

            {/* 전사 결과 영역 */}
            <div className="transcription-panel">
                {/* 헤더 */}
                <div className="transcription-header">
                    <h2 className="transcription-title">실시간 전사 결과</h2>

                    {/* 액션 버튼들 */}
                    <div className="action-buttons">
                        <button
                            onClick={() => copyToClipboard(transcript)}
                            className="action-button"
                            title="전체 텍스트 복사"
                            disabled={!transcript}
                        >
                            <Copy />
                        </button>

                        <button
                            onClick={handleExportText}
                            className="action-button"
                            title="TXT 파일로 내보내기"
                            disabled={!transcript}
                        >
                            <Download />
                        </button>

                        <button
                            onClick={handleExportJson}
                            className="action-button"
                            title="JSON 파일로 내보내기"
                            disabled={!transcript}
                        >
                            <Download />
                        </button>

                        <button
                            onClick={clearTranscripts}
                            className="action-button danger"
                            title="전사 내용 지우기"
                        >
                            <Trash2 />
                        </button>
                    </div>
                </div>

                {/* 전사 내용 */}
                <div ref={boxRef} className="transcription-content">
                    {transcript || interim ? (
                        <div className="transcript-items">
                            {/* 완료된 전사 결과들 */}
                            {transcriptItems
                                .filter(item => !item.isPartial)
                                .map((item) => (
                                    <div key={item.id} className="transcript-item">
                                        <div className="transcript-timestamp">
                                            {item.timestamp.toLocaleTimeString()}
                                        </div>
                                        <div className="transcript-text">
                                            {item.text}
                                        </div>
                                    </div>
                                ))}

                            {/* 현재 진행 중인 부분 전사 */}
                            {interim && (
                                <div className="transcript-item partial">
                                    <div className="transcript-status">
                                        <div className="transcript-status-dot"></div>
                                        실시간 전사 중...
                                    </div>
                                    <div className="transcript-text">
                                        {interim}
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="transcription-empty">
                            <div className="transcription-empty-icon">🎤</div>
                            <div className="transcription-empty-title">음성 전사 준비됨</div>
                            <div className="transcription-empty-text">
                                위의 <strong>"Start Recording"</strong> 버튼을 눌러 실시간 음성 전사를 시작하세요.
                                <br />
                                말하는 내용이 실시간으로 이곳에 표시됩니다.
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 사용법 안내 */}
            {!transcript && !interim && (
                <div className="usage-guide">
                    <h3 className="usage-title">사용법</h3>
                    <div className="usage-steps">
                        <div className="usage-step">
                            <span className="usage-step-number">1.</span>
                            <span><strong>"Start Recording"</strong> 버튼을 클릭하여 연결을 시작합니다.</span>
                        </div>
                        <div className="usage-step">
                            <span className="usage-step-number">2.</span>
                            <span>마이크 권한을 허용하고 연결이 완료될 때까지 기다립니다.</span>
                        </div>
                        <div className="usage-step">
                            <span className="usage-step-number">3.</span>
                            <span>연결이 완료되면 말하기 시작하세요. 실시간으로 전사됩니다.</span>
                        </div>
                        <div className="usage-step">
                            <span className="usage-step-number">4.</span>
                            <span>완료되면 <strong>"Stop Recording"</strong>을 클릭하여 종료합니다.</span>
                        </div>
                    </div>
                </div>
            )}

            {/* 숨겨진 오디오 엘리먼트 */}
            <audio id="oai-audio" autoPlay style={{ display: 'none' }}></audio>
        </div>
    );
};