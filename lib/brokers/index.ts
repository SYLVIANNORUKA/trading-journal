export type NormalizedTrade = {
  symbol: string;
  direction: "long" | "short";
  entry_price: number;
  exit_price: number;
  position_size: number;
  entry_time: string;
  exit_time: string;
  fees: number;
  pnl: number;
  r_multiple: number;
  market: "crypto" | "forex" | "stocks";
  notes: string;
  tags: string[];
};

export type BrokerTestResult = {
  success: boolean;
  accountId: string;
  error?: string;
};

export type BrokerClient = {
  testConnection: (
    apiKey: string,
    apiSecret: string,
    accountId?: string,
  ) => Promise<BrokerTestResult>;
  fetchTrades: (
    apiKey: string,
    apiSecret: string,
    since: Date,
    accountId?: string,
  ) => Promise<NormalizedTrade[]>;
};

import * as binanceClient from "./binance";
import * as bybitClient from "./bybit";
import * as oandaClient from "./oanda";

export function getBrokerClient(broker: string): BrokerClient {
  if (broker === "binance") {
    return {
      testConnection: binanceClient.testConnection,
      fetchTrades: binanceClient.fetchTrades,
    };
  }

  if (broker === "bybit") {
    return {
      testConnection: bybitClient.testConnection,
      fetchTrades: bybitClient.fetchTrades,
    };
  }

  if (broker === "oanda") {
    return {
      testConnection: oandaClient.testConnection,
      fetchTrades: oandaClient.fetchTrades,
    };
  }

  throw new Error(`Unsupported broker: ${broker}`);
}
