/**
 * 接口基础响应结构
 */
export interface BaseResponse<T = unknown> {
  /**
   * 业务状态码
   */
  code: number

  /**
   * 提示信息
   */
  message: string

  /**
   * 实际数据
   */
  data: T
}

/**
 * 分页数据结构
 */
export interface PageResult<T = unknown> {
  /**
   * 当前页数据列表
   */
  records: T[]

  /**
   * 当前页码
   */
  current: number

  /**
   * 每页数量
   */
  size: number

  /**
   * 数据总条数
   */
  total: number
}

