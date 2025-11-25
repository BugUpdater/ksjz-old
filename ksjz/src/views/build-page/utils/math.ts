/**
 * 最大公约数
 */
export const getGCD = (num1: number, num2: number): number => {
  if (num2 === 0) {
    return num1
  }
  return getGCD(num2, num1 % num2)
}

/**
 * 最小公倍数
 */
export const getLCM = (num1: number, num2: number) => {
  const gcd = getGCD(num1, num2)
  return (num1 * num2) / gcd
}

/**
 * 简化比例
 * eg: 图片比例 1280:960 --> 4:3
 */
export const simplifyRatio = (num1: number, num2: number) => {
  const gcd = getGCD(num1, num2)
  return [num1 / gcd, num2 / gcd] as const
}
