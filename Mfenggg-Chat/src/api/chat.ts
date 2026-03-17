import request from './request'

/**
 * 获得对话接口
 */
export const getChat = (params: any) => {
    return request.get('/ai/chat/stream', { params })
}