//+------------------------------------------------------------------+
//|                                              Trademind MT5 EA      |
//|         Auto-sync closed deals to Trademind trading journal        |
//+------------------------------------------------------------------+
#property strict

input string WebhookURL   = "https://yourapp.com/api/webhooks/mt5";
input string WebhookToken = "paste-your-token-here";

//+------------------------------------------------------------------+
//| Escape JSON string content                                       |
//+------------------------------------------------------------------+
string JsonEscape(string value) {
   string out = value;
   StringReplace(out, "\\", "\\\\");
   StringReplace(out, "\"", "\\\"");
   StringReplace(out, "\r", " ");
   StringReplace(out, "\n", " ");
   return out;
}

//+------------------------------------------------------------------+
//| Convert datetime to string                                       |
//+------------------------------------------------------------------+
string ToIso(datetime t) {
   return TimeToString(t, TIME_DATE | TIME_MINUTES | TIME_SECONDS);
}

//+------------------------------------------------------------------+
//| Send JSON payload with native MT5 WebRequest                     |
//+------------------------------------------------------------------+
bool SendWebhook(string body, string &responseBody, int &statusCode) {
   string headers =
      "Content-Type: application/json\r\n"
      "Authorization: Bearer " + WebhookToken + "\r\n";

   uchar requestData[];
   StringToCharArray(body, requestData, 0, WHOLE_ARRAY, CP_UTF8);
   int requestSize = ArraySize(requestData) - 1;
   if(requestSize < 0) requestSize = 0;

   uchar result[];
   string resultHeaders;
   ResetLastError();

   statusCode = WebRequest("POST", WebhookURL, headers, 10000, requestData, result, resultHeaders);
   if(statusCode == -1) {
      Print("Trademind MT5 EA: WebRequest failed. Error: ", GetLastError());
      return false;
   }

   responseBody = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
   return true;
}

//+------------------------------------------------------------------+
//| Build payload from a closed deal                                 |
//+------------------------------------------------------------------+
string BuildDealPayload(ulong dealTicket) {
   string symbol = HistoryDealGetString(dealTicket, DEAL_SYMBOL);
   string comment = HistoryDealGetString(dealTicket, DEAL_COMMENT);
   long dealType = HistoryDealGetInteger(dealTicket, DEAL_TYPE);
   string typeText = (dealType == DEAL_TYPE_BUY) ? "DEAL_TYPE_BUY" : "DEAL_TYPE_SELL";

   ulong positionId = (ulong)HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);
   double priceOpen = 0.0;
   datetime timeOpen = (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);

   // Try to locate matching entry deal for same position to enrich open fields.
   int totalDeals = HistoryDealsTotal();
   for(int i = 0; i < totalDeals; i++) {
      ulong candidate = HistoryDealGetTicket(i);
      if(candidate == 0 || candidate == dealTicket) continue;

      ulong candidatePos = (ulong)HistoryDealGetInteger(candidate, DEAL_POSITION_ID);
      long candidateEntry = HistoryDealGetInteger(candidate, DEAL_ENTRY);
      if(candidatePos == positionId && candidateEntry == DEAL_ENTRY_IN) {
         priceOpen = HistoryDealGetDouble(candidate, DEAL_PRICE);
         timeOpen = (datetime)HistoryDealGetInteger(candidate, DEAL_TIME);
      }
   }

   if(priceOpen <= 0.0) {
      priceOpen = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
   }

   double volume = HistoryDealGetDouble(dealTicket, DEAL_VOLUME);
   double priceClose = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
   datetime timeClose = (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);
   double commission = HistoryDealGetDouble(dealTicket, DEAL_COMMISSION);
   double swap = HistoryDealGetDouble(dealTicket, DEAL_SWAP);
   double profit = HistoryDealGetDouble(dealTicket, DEAL_PROFIT);

   string json =
      "{"
      "\"ticket\":" + IntegerToString((int)dealTicket) + ","
      "\"symbol\":\"" + JsonEscape(symbol) + "\","
      "\"type\":\"" + typeText + "\","
      "\"volume\":" + DoubleToString(volume, 2) + ","
      "\"price_open\":" + DoubleToString(priceOpen, _Digits) + ","
      "\"price_close\":" + DoubleToString(priceClose, _Digits) + ","
      "\"time_open\":\"" + ToIso(timeOpen) + "\","
      "\"time_close\":\"" + ToIso(timeClose) + "\","
      "\"commission\":" + DoubleToString(commission, 2) + ","
      "\"swap\":" + DoubleToString(swap, 2) + ","
      "\"profit\":" + DoubleToString(profit, 2) + ","
      "\"comment\":\"" + JsonEscape(comment) + "\""
      "}";

   return json;
}

//+------------------------------------------------------------------+
//| EA initialization: perform connection test                        |
//+------------------------------------------------------------------+
int OnInit() {
   datetime now = TimeCurrent();
   string pingJson =
      "{"
      "\"ticket\":0,"
      "\"symbol\":\"PING\","
      "\"type\":\"DEAL_TYPE_BUY\","
      "\"volume\":0,"
      "\"price_open\":0,"
      "\"price_close\":0,"
      "\"time_open\":\"" + ToIso(now) + "\","
      "\"time_close\":\"" + ToIso(now) + "\","
      "\"commission\":0,"
      "\"swap\":0,"
      "\"profit\":0,"
      "\"comment\":\"trademind-ea-ping\""
      "}";

   string response;
   int status = 0;
   bool ok = SendWebhook(pingJson, response, status);

   if(!ok || status < 200 || status >= 300) {
      Alert("Trademind MT5 EA: Connection failed. Add webhook URL in MT5 allowed WebRequest list.");
      return(INIT_FAILED);
   }

   Alert("Trademind Connected Successfully");
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Handle trade transactions                                        |
//+------------------------------------------------------------------+
void OnTradeTransaction(
   const MqlTradeTransaction &trans,
   const MqlTradeRequest &request,
   const MqlTradeResult &result
) {
   // Trigger only when a deal is added to history.
   if(trans.type != TRADE_TRANSACTION_DEAL_ADD) return;
   if(trans.deal <= 0) return;

   if(!HistoryDealSelect(trans.deal)) return;

   long entryType = HistoryDealGetInteger(trans.deal, DEAL_ENTRY);
   long dealType = HistoryDealGetInteger(trans.deal, DEAL_TYPE);

   // Only process closing deals (DEAL_ENTRY_OUT) and skip balance/credit.
   if(entryType != DEAL_ENTRY_OUT) return;
   if(dealType == DEAL_TYPE_BALANCE || dealType == DEAL_TYPE_CREDIT) return;
   if(dealType != DEAL_TYPE_BUY && dealType != DEAL_TYPE_SELL) return;

   string payload = BuildDealPayload(trans.deal);
   string response;
   int status = 0;
   bool sent = SendWebhook(payload, response, status);

   if(!sent || status < 200 || status >= 300) {
      Print("Trademind MT5 EA: Failed sync for deal #", trans.deal, ". HTTP: ", status, " body: ", response);
      return;
   }

   Print("Trademind MT5 EA: Synced deal #", trans.deal, ". Response: ", response);
}
