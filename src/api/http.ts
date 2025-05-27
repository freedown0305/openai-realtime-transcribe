import axios from 'axios';

// 백엔드 Laravel 응답에 맞는 타입 정의
export interface PresignedRes {
    id: string;                    // sess_... 형태의 세션 ID
    client_secret: {
        value: string;             // 실제 토큰 값
        expires_at: number;        // 만료 시간 (Unix timestamp)
    };
    expires_at: string;            // ISO 형태의 만료 시간
    model: string;                 // 사용된 모델 (gpt-4o-transcribe)
    [key: string]: any;            // 추가 필드들
}

// HTTP 클라이언트 설정
export const http = axios.create({
    baseURL: import.meta.env.VITE_API_BASE,
    withCredentials: false, // CSRF 토큰을 위해 true로 설정
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    }
});

// CSRF 토큰 자동 추가 (Laravel 사용 시)
http.interceptors.request.use((config) => {
    // CSRF 토큰이 meta 태그에 있다면 자동으로 추가
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    if (token && config.headers) {
        config.headers['X-CSRF-TOKEN'] = token;
    }
    return config;
});

// 응답 에러 처리
http.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        console.error('API Error:', error);

        // 타입 가드를 사용한 안전한 에러 처리
        if (error && typeof error === 'object' && 'response' in error) {
            const axiosError = error as {
                response?: {
                    status?: number;
                    data?: unknown;
                };
            };

            // 인증 에러 처리
            if (axiosError.response?.status === 401) {
                console.error('Authentication failed');
                // 필요시 로그인 페이지로 리다이렉트
            }

            // 서버 에러 처리
            if (axiosError.response?.status && axiosError.response.status >= 500) {
                console.error('Server error occurred');
            }
        }

        return Promise.reject(error);
    }
);

// 실시간 전사 세션 생성 API 호출
export const fetchSpeechSession = async (options?: {
    language?: string;
    model?: 'gpt-4o-transcribe' | 'gpt-4o-mini-transcribe';
}) => {
    try {
        console.log('Fetching speech session with options:', options);

        // 기본 파라미터만 사용 (noise reduction 제거)
        const requestData = {
            model: options?.model || 'gpt-4o-mini-transcribe',
            language: options?.language || 'ko',
            input_audio_noise_reduction: 'near_field',
            silence_duration_ms: 1500,
            prefix_padding_ms: 300,
            threshold: 0.7,
        };

        console.log('Sending request to backend:', requestData);

        const response = await http.post<PresignedRes>('/openai/realtime-transcription/presigned-key', requestData);

        console.log('Backend response:', response.data);

        // 응답 데이터 검증
        if (!response.data.client_secret?.value) {
            throw new Error('Invalid response: missing client_secret');
        }

        return response.data;
    } catch (error) {
        console.error('Failed to fetch speech session:', error);

        // Axios 에러인 경우 더 자세한 정보 추출
        if (error instanceof Error && 'response' in error) {
            const axiosError = error as {
                response?: {
                    status?: number;
                    data?: {
                        message?: string;
                        error?: { message?: string };
                    };
                    statusText?: string;
                    headers?: Record<string, string>;
                };
                message: string;
            };

            const status = axiosError.response?.status;
            const errorData = axiosError.response?.data;

            console.error('API Error Details:', {
                status,
                data: errorData,
                headers: axiosError.response?.headers
            });

            let errorMessage = 'Backend API Error';

            if (errorData?.message) {
                errorMessage = errorData.message;
            } else if (errorData?.error?.message) {
                errorMessage = errorData.error.message;
            } else if (axiosError.response?.statusText) {
                errorMessage = axiosError.response.statusText;
            } else if (axiosError.message) {
                errorMessage = axiosError.message;
            }

            throw new Error(`${errorMessage} (Status: ${status})`);
        }

        throw new Error(
            error instanceof Error
                ? error.message
                : 'Failed to create transcription session'
        );
    }
};

// 세션 상태 확인 API (선택적 - 백엔드에 해당 엔드포인트가 있는 경우)
export const checkSessionStatus = async (sessionId: string) => {
    try {
        const response = await http.get(`/openai/session/${sessionId}/status`);
        return response.data;
    } catch (error) {
        console.error('Failed to check session status:', error);
        throw error;
    }
};

// 기타 유틸리티 함수들
export const isTokenExpired = (expiresAt: number): boolean => {
    return Date.now() >= expiresAt * 1000; // Unix timestamp를 milliseconds로 변환
};

export const getTokenTimeRemaining = (expiresAt: number): number => {
    const remaining = (expiresAt * 1000) - Date.now();
    return Math.max(0, Math.floor(remaining / 1000)); // 초 단위로 반환
};