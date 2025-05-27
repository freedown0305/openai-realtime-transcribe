import { create } from 'zustand';

interface TranscriptItem {
    id: string;
    text: string;
    timestamp: Date;
    isPartial: boolean;
}

interface SpeechState {
    // 실시간 전사 상태
    transcript: string;          // 완료된 전사 텍스트들 (누적)
    interim: string;            // 현재 진행 중인 부분 전사
    transcriptItems: TranscriptItem[]; // 모든 전사 아이템들

    // 연결 및 녹음 상태
    isConnected: boolean;
    isRecording: boolean;

    // 통계
    totalTranscripts: number;
    averageLatency: number;
    latencyTimes: number[];
    startTime: Date | null;

    // Actions
    setInterim: (text: string) => void;
    setFinal: (text: string) => void;
    addTranscriptItem: (item: Omit<TranscriptItem, 'id'>) => void;
    setConnectionStatus: (connected: boolean) => void;
    setRecordingStatus: (recording: boolean) => void;
    addLatency: (latency: number) => void;
    setStartTime: (time: Date | null) => void;
    clearTranscripts: () => void;

    // 유틸리티
    getFullTranscriptText: () => string;
    exportAsText: () => string;
    exportAsJson: () => object;
}

export const useSpeechStore = create<SpeechState>((set, get) => ({
    // 초기 상태
    transcript: '',
    interim: '',
    transcriptItems: [],
    isConnected: false,
    isRecording: false,
    totalTranscripts: 0,
    averageLatency: 0,
    latencyTimes: [],
    startTime: null,

    // Actions
    setInterim: (text: string) => {
        set({ interim: text });
    },

    setFinal: (text: string) => {
        if (!text.trim()) return;

        const state = get();
        const newItem: TranscriptItem = {
            id: `transcript-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            text: text.trim(),
            timestamp: new Date(),
            isPartial: false
        };

        set({
            transcript: state.transcript + (state.transcript ? '\n\n' : '') + text.trim(),
            interim: '', // 완료되면 interim 초기화
            transcriptItems: [...state.transcriptItems, newItem],
            totalTranscripts: state.totalTranscripts + 1
        });
    },

    addTranscriptItem: (item) => {
        const state = get();
        const newItem: TranscriptItem = {
            ...item,
            id: `transcript-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        };

        set({
            transcriptItems: [...state.transcriptItems, newItem]
        });
    },

    setConnectionStatus: (connected: boolean) => {
        set({ isConnected: connected });
    },

    setRecordingStatus: (recording: boolean) => {
        set({ isRecording: recording });
    },

    addLatency: (latency: number) => {
        const state = get();
        const newLatencyTimes = [...state.latencyTimes, latency];
        const averageLatency = newLatencyTimes.reduce((a, b) => a + b, 0) / newLatencyTimes.length;

        set({
            latencyTimes: newLatencyTimes,
            averageLatency: Math.round(averageLatency)
        });
    },

    setStartTime: (time: Date | null) => {
        set({ startTime: time });
    },

    clearTranscripts: () => {
        set({
            transcript: '',
            interim: '',
            transcriptItems: [],
            totalTranscripts: 0,
            averageLatency: 0,
            latencyTimes: [],
            startTime: null
        });
    },

    // 유틸리티 함수들
    getFullTranscriptText: () => {
        const state = get();
        return state.transcriptItems
            .filter(item => !item.isPartial)
            .map(item => item.text)
            .join('\n\n');
    },

    exportAsText: () => {
        const state = get();
        return state.transcriptItems
            .filter(item => !item.isPartial)
            .map(item => `[${item.timestamp.toLocaleTimeString()}] ${item.text}`)
            .join('\n\n');
    },

    exportAsJson: () => {
        const state = get();
        return {
            transcripts: state.transcriptItems.filter(item => !item.isPartial),
            stats: {
                totalTranscripts: state.totalTranscripts,
                averageLatency: state.averageLatency,
                sessionDuration: state.startTime ?
                    Date.now() - state.startTime.getTime() : 0
            },
            exportedAt: new Date().toISOString()
        };
    }
}));