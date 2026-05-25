import crypto from 'node:crypto';

type QueryParams = Record<string, string>;

function pad2(input: number): string {
  return input < 10 ? `0${input}` : String(input);
}

function formatDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const min = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  return `${yyyy}${mm}${dd}${hh}${min}${ss}`;
}

function sortParams(params: QueryParams): QueryParams {
  const sorted: QueryParams = {};
  Object.keys(params)
    .sort()
    .forEach((key) => {
      sorted[key] = params[key];
    });
  return sorted;
}

function toSignData(params: QueryParams): string {
  return Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/%20/g, '+')}`)
    .join('&');
}

function signData(data: string, secret: string): string {
  return crypto.createHmac('sha512', secret).update(Buffer.from(data, 'utf8')).digest('hex');
}

export function buildVnpayUrl(input: {
  baseUrl: string;
  tmnCode: string;
  hashSecret: string;
  returnUrl: string;
  txnRef: string;
  amountVnd: number;
  orderInfo: string;
  ipAddr: string;
}): string {
  const params = sortParams({
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: input.tmnCode,
    vnp_Locale: 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: input.txnRef,
    vnp_OrderInfo: input.orderInfo,
    vnp_OrderType: 'fashion',
    vnp_Amount: String(Math.round(input.amountVnd * 100)),
    vnp_ReturnUrl: input.returnUrl,
    vnp_IpAddr: input.ipAddr,
    vnp_CreateDate: formatDate(new Date()),
  });

  const signPayload = toSignData(params);
  const secureHash = signData(signPayload, input.hashSecret);
  return `${input.baseUrl}?${signPayload}&vnp_SecureHash=${secureHash}`;
}

export function verifyVnpaySignature(input: {
  query: Record<string, unknown>;
  hashSecret: string;
}): boolean {
  const secureHash = String(input.query.vnp_SecureHash ?? '');
  if (!secureHash) {
    return false;
  }

  const prepared: QueryParams = {};
  Object.entries(input.query).forEach(([key, rawValue]) => {
    if (key === 'vnp_SecureHash' || key === 'vnp_SecureHashType') {
      return;
    }

    if (typeof rawValue === 'string') {
      prepared[key] = rawValue;
      return;
    }

    if (Array.isArray(rawValue) && rawValue.length > 0) {
      prepared[key] = rawValue[0];
    }
  });

  const sorted = sortParams(prepared);
  const signPayload = toSignData(sorted);
  const expected = signData(signPayload, input.hashSecret);
  return expected.toLowerCase() === secureHash.toLowerCase();
}
