import { useRef, useState, useCallback } from 'react';
import { fetchSpeechSession } from '../api/http';
import { useSpeechStore } from '../store/useSpeechStore';

interface TranscriptionEvent {
    type: string;
    transcript?: string;
    delta?: string;
    text?: string;
    error?: {
        type: string;
        code: string;
        message: string;
    };
    [key: string]: any;
}

export const useSpeechRTC = () => {
    const {
        setInterim,
        setFinal,
        setConnectionStatus,
        setRecordingStatus,
        addLatency,
        setStartTime
    } = useSpeechStore();

    const pc = useRef<RTCPeerConnection | null>(null);
    const dc = useRef<RTCDataChannel | null>(null);
    const mediaStream = useRef<MediaStream | null>(null);
    const [active, setActive] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // 실시간 전사 이벤트 처리 (전사 전용 세션)
    const handleTranscriptionEvent = useCallback((event: TranscriptionEvent) => {
        console.log('🎤 Transcription event details:', {
            type: event.type,
            full_event: event
        });

        switch (event.type) {
            // ✅ 전사 전용 세션의 주요 이벤트들
            case 'input_audio_transcription.completed':
            case 'transcription.completed':
                console.log('📝 Final transcription:', event.transcript || event.text);
                if (event.transcript || event.text) {
                    setFinal(event.transcript || event.text || '');
                    addLatency(100);
                }
                break;

            case 'input_audio_transcription.delta':
            case 'transcription.delta':
                console.log('⚡ Partial transcription:', event.delta || event.text);
                if (event.delta || event.text) {
                    setInterim(event.delta || event.text || '');
                }
                break;

            // 🔄 대화형 API 이벤트들 (호환성)
            case 'conversation.item.input_audio_transcription.completed':
                console.log('📝 Final transcription (conversation):', event.transcript);
                if (event.transcript) {
                    setFinal(event.transcript);
                    addLatency(100);
                }
                break;

            case 'conversation.item.input_audio_transcription.delta':
                console.log('⚡ Partial transcription (conversation):', event.delta);
                if (event.delta) {
                    setInterim(event.delta);
                }
                break;

            // 음성 감지
            case 'input_audio_buffer.speech_started':
            case 'speech_started':
                console.log('🗣️ Speech started');
                break;

            case 'input_audio_buffer.speech_stopped':
            case 'speech_stopped':
                console.log('🔇 Speech stopped');
                setInterim('');
                break;

            // 세션 이벤트
            case 'session.created':
            case 'session.updated':
            case 'transcription_session.created':
            case 'transcription_session.updated':
                console.log('⚙️ Session event:', event.type);
                break;

            // 에러 처리
            case 'error':
                console.error('❌ Transcription error:', event.error);
                setError(event.error?.message || 'Unknown transcription error');
                break;

            default:
                console.log('❓ Unhandled event:', event.type);
                console.log('📄 Full event:', JSON.stringify(event, null, 2));

                // 알려지지 않은 이벤트에서도 텍스트 추출 시도
                if (event.text) {
                    console.log('🔍 Found text:', event.text);
                    setFinal(event.text);
                } else if (event.transcript) {
                    console.log('🔍 Found transcript:', event.transcript);
                    setFinal(event.transcript);
                }
        }
    }, [setInterim, setFinal, addLatency]);

    // 리소스 정리 함수 (먼저 정의)
    const cleanup = useCallback(() => {
        console.log('Cleaning up resources...');

        // 데이터 채널 정리
        if (dc.current) {
            dc.current.close();
            dc.current = null;
        }

        // 미디어 스트림 정리
        if (mediaStream.current) {
            mediaStream.current.getTracks().forEach(track => {
                track.stop();
            });
            mediaStream.current = null;
        }

        // Peer connection 정리
        if (pc.current) {
            pc.current.close();
            pc.current = null;
        }

        setActive(false);
        setRecordingStatus(false);
        setConnectionStatus(false);
        setIsConnecting(false);
        setStartTime(null);
    }, [setConnectionStatus, setRecordingStatus, setStartTime]);

    // WebRTC 연결 생성
    const createPeer = useCallback(async () => {
        try {
            setIsConnecting(true);
            setError(null);

            console.log('Starting transcription session...');

            // 1. 백엔드에서 실시간 전사 세션 토큰 받아오기
            const sessionData = await fetchSpeechSession({
                model: 'gpt-4o-mini-transcribe',
                language: 'ko'
            });

            console.log('Session data received:', sessionData);

            // 2. RTCPeerConnection 생성
            const peer = new RTCPeerConnection({
                iceServers: [] // STUN/TURN 서버가 필요한 경우 추가
            });
            pc.current = peer;

            // 연결 상태 모니터링
            peer.onconnectionstatechange = () => {
                console.log('Connection state:', peer.connectionState);
                setConnectionStatus(peer.connectionState === 'connected');

                if (peer.connectionState === 'failed' || peer.connectionState === 'disconnected') {
                    setError('WebRTC connection failed');
                    cleanup();
                }
            };

            // ICE connection 상태 모니터링
            peer.oniceconnectionstatechange = () => {
                console.log('ICE connection state:', peer.iceConnectionState);
            };

            // 3. 마이크 권한 및 오디오 스트림 획득
            console.log('Getting microphone access...');
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    sampleRate: 24000,
                    channelCount: 1
                }
            });
            mediaStream.current = stream;

            // 🔍 오디오 스트림 정보 로깅
            console.log('🎤 Audio stream info:', {
                tracks: stream.getAudioTracks().length,
                trackSettings: stream.getAudioTracks()[0]?.getSettings(),
                trackConstraints: stream.getAudioTracks()[0]?.getConstraints()
            });

            // 오디오 트랙을 peer connection에 추가
            stream.getAudioTracks().forEach(track => {
                console.log('🎵 Adding audio track:', track.label || 'Unknown microphone');
                peer.addTrack(track, stream);
            });

            // 4. 데이터 채널 생성
            console.log('Creating data channel...');
            const channel = peer.createDataChannel('oai-events');
            dc.current = channel;

            // 데이터 채널 이벤트 핸들러
            channel.onopen = () => {
                console.log('📡 Data channel opened for transcription-only session');

                // ✅ 전사 전용 세션은 이미 백엔드에서 완전히 설정됨
                // 추가 설정 불필요 - 바로 시작
                console.log('🎯 Transcription session ready (pre-configured)');

                setActive(true);
                setRecordingStatus(true);
                setStartTime(new Date());
                setIsConnecting(false);
            };

            channel.onmessage = (event) => {
                try {
                    const message: TranscriptionEvent = JSON.parse(event.data);
                    handleTranscriptionEvent(message);
                } catch (err) {
                    console.error('Failed to parse data channel message:', err);
                }
            };

            channel.onerror = (error) => {
                console.error('Data channel error:', error);
                setError('Data channel error occurred');
            };

            channel.onclose = () => {
                console.log('Data channel closed');
            };

            // 5. SDP Offer 생성
            console.log('Creating SDP offer...');
            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);

            // 6. OpenAI 전사 전용 엔드포인트에 연결 (모델 파라미터 없음)
            console.log('Sending SDP to OpenAI Transcription endpoint (no model parameter)...');
            const response = await fetch(
                'https://api.openai.com/v1/realtime',  // 전사 전용: 모델 파라미터 제거
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${sessionData.client_secret.value}`,
                        'Content-Type': 'application/sdp'
                    },
                    body: offer.sdp
                }
            );

            if (!response.ok) {
                const errorText = await response.text();
                console.error('SDP exchange failed:', response.status, errorText);
                throw new Error(`SDP exchange failed: ${response.status} ${errorText}`);
            }

            // 7. Answer SDP 설정
            const answerSdp = await response.text();
            await peer.setRemoteDescription({
                type: 'answer',
                sdp: answerSdp
            });

            console.log('WebRTC transcription connection established successfully');

        } catch (err) {
            console.error('Failed to create peer connection:', err);
            setError(err instanceof Error ? err.message : 'Unknown connection error');
            setIsConnecting(false);
            cleanup();
        }
    }, [handleTranscriptionEvent, setConnectionStatus, setRecordingStatus, setStartTime, cleanup]);

    // 녹음 시작
    const startRecording = useCallback(async () => {
        if (isConnecting || active) return;

        try {
            await createPeer();
        } catch (err) {
            console.error('Failed to start recording:', err);
            setError(err instanceof Error ? err.message : 'Failed to start recording');
        }
    }, [isConnecting, active, createPeer]);

    // 녹음 중지
    const stopRecording = useCallback(() => {
        if (!active) return;

        console.log('🛑 Stopping transcription session...');

        // ❌ commit 메시지 제거 - server VAD가 자동 처리하므로 불필요
        // 실시간 전사에서는 수동 commit이 오히려 에러를 발생시킴

        // 즉시 정리 (딜레이 불필요)
        cleanup();
    }, [active, cleanup]);

    // 일시정지/재개 (WebRTC에서는 트랙 활성화/비활성화로 구현)
    const togglePause = useCallback((paused: boolean) => {
        if (!mediaStream.current) return;

        mediaStream.current.getAudioTracks().forEach(track => {
            track.enabled = !paused;
        });
    }, []);

    return {
        active,
        isConnecting,
        error,
        startRecording,
        stopRecording,
        togglePause,
        cleanup
    };
};