//+------------------------------------------------------------------+
//|                                              Trademind MT4 EA      |
//|        Auto-sync closed trades to Trademind trading journal        |
//+------------------------------------------------------------------+
#property strict

//--- input parameters
input string WebhookURL   = "https://yourapp.com/api/webhooks/mt4";
input string WebhookToken = "paste-your-token-here";

//--- WinInet imports (MT4 build 600+)
import "wininet.dll"
int InternetOpenA(string lpszAgent, int dwAccessType, string lpszProxyName, string lpszProxyBypass, int dwFlags);
int InternetConnectA(int hInternet, string lpszServerName, int nServerPort, string lpszUsername, string lpszPassword, int dwService, int dwFlags, int dwContext);
int HttpOpenRequestA(int hConnect, string lpszVerb, string lpszObjectName, string lpszVersion, string lpszReferrer, int lplpszAcceptTypes, int dwFlags, int dwContext);
int HttpSendRequestA(int hRequest, string lpszHeaders, int dwHeadersLength, uchar &lpOptional[], int dwOptionalLength);
int InternetReadFile(int hFile, uchar &lpBuffer[], int dwNumberOfBytesToRead, int &lpdwNumberOfBytesRead);
int InternetCloseHandle(int hInet);
import

int g_openTickets[];

//+------------------------------------------------------------------+
//| Escape JSON control characters                                   |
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
//| Convert datetime to ISO string                                   |
//+------------------------------------------------------------------+
string ToIso(datetime t) {
   return TimeToString(t, TIME_DATE | TIME_MINUTES | TIME_SECONDS);
}

//+------------------------------------------------------------------+
//| Parse URL into host/path/port/HTTPS                              |
//+------------------------------------------------------------------+
bool ParseURL(string url, string &host, string &path, int &port, bool &isHttps) {
   string work = url;
   isHttps = false;
   port = 80;

   if(StringFind(work, "https://") == 0) {
      isHttps = true;
      port = 443;
      work = StringSubstr(work, 8);
   } else if(StringFind(work, "http://") == 0) {
      isHttps = false;
      port = 80;
      work = StringSubstr(work, 7);
   }

   int slashPos = StringFind(work, "/");
   if(slashPos < 0) {
      host = work;
      path = "/";
   } else {
      host = StringSubstr(work, 0, slashPos);
      path = StringSubstr(work, slashPos);
   }

   int colonPos = StringFind(host, ":");
   if(colonPos > 0) {
      port = (int)StringToInteger(StringSubstr(host, colonPos + 1));
      host = StringSubstr(host, 0, colonPos);
   }

   return StringLen(host) > 0;
}

//+------------------------------------------------------------------+
//| Send HTTP POST JSON via WinInet                                  |
//+------------------------------------------------------------------+
bool SendJson(string url, string token, string body, int &statusCode, string &responseText) {
   string host, path;
   int port;
   bool isHttps;
   if(!ParseURL(url, host, path, port, isHttps)) {
      Print("Trademind EA: Invalid webhook URL.");
      return false;
   }

   int hInternet = InternetOpenA("Trademind-MT4-EA", 1, "", "", 0);
   if(hInternet == 0) {
      Print("Trademind EA: InternetOpenA failed.");
      return false;
   }

   int hConnect = InternetConnectA(hInternet, host, port, "", "", 3, 0, 0);
   if(hConnect == 0) {
      Print("Trademind EA: InternetConnectA failed.");
      InternetCloseHandle(hInternet);
      return false;
   }

   int flags = 0x84000000; // INTERNET_FLAG_RELOAD | INTERNET_FLAG_NO_CACHE_WRITE
   if(isHttps) flags = flags | 0x00800000 | 0x00002000; // secure + ignore cert date invalid

   int hRequest = HttpOpenRequestA(hConnect, "POST", path, "HTTP/1.1", "", 0, flags, 0);
   if(hRequest == 0) {
      Print("Trademind EA: HttpOpenRequestA failed.");
      InternetCloseHandle(hConnect);
      InternetCloseHandle(hInternet);
      return false;
   }

   string headers = "Content-Type: application/json\r\nAuthorization: Bearer " + token + "\r\n";
   uchar postData[];
   StringToCharArray(body, postData, 0, WHOLE_ARRAY, CP_UTF8);
   int postLen = ArraySize(postData) - 1;
   if(postLen < 0) postLen = 0;

   bool sent = HttpSendRequestA(hRequest, headers, StringLen(headers), postData, postLen) != 0;
   if(!sent) {
      Print("Trademind EA: HttpSendRequestA failed.");
      InternetCloseHandle(hRequest);
      InternetCloseHandle(hConnect);
      InternetCloseHandle(hInternet);
      return false;
   }

   responseText = "";
   statusCode = 200;
   uchar buffer[1024];
   int bytesRead = 0;
   while(InternetReadFile(hRequest, buffer, 1024, bytesRead) != 0 && bytesRead > 0) {
      string chunk = CharArrayToString(buffer, 0, bytesRead, CP_UTF8);
      responseText = responseText + chunk;
   }

   InternetCloseHandle(hRequest);
   InternetCloseHandle(hConnect);
   InternetCloseHandle(hInternet);
   return true;
}

//+------------------------------------------------------------------+
//| Build closed trade JSON payload                                  |
//+------------------------------------------------------------------+
string BuildTradeJson() {
   string typeText = (OrderType() == OP_BUY) ? "buy" : "sell";
   string symbol = JsonEscape(OrderSymbol());
   string comment = JsonEscape(OrderComment());

   string json =
      "{"
      "\"ticket\":" + IntegerToString(OrderTicket()) + ","
      "\"symbol\":\"" + symbol + "\","
      "\"type\":\"" + typeText + "\","
      "\"lots\":" + DoubleToString(OrderLots(), 2) + ","
      "\"open_price\":" + DoubleToString(OrderOpenPrice(), Digits) + ","
      "\"close_price\":" + DoubleToString(OrderClosePrice(), Digits) + ","
      "\"open_time\":\"" + ToIso(OrderOpenTime()) + "\","
      "\"close_time\":\"" + ToIso(OrderCloseTime()) + "\","
      "\"commission\":" + DoubleToString(OrderCommission(), 2) + ","
      "\"swap\":" + DoubleToString(OrderSwap(), 2) + ","
      "\"profit\":" + DoubleToString(OrderProfit(), 2) + ","
      "\"comment\":\"" + comment + "\""
      "}";

   return json;
}

//+------------------------------------------------------------------+
//| Send a single closed trade to Trademind                           |
//+------------------------------------------------------------------+
void SendClosedTrade(int ticket) {
   if(!OrderSelect(ticket, SELECT_BY_TICKET, MODE_HISTORY)) return;
   if(OrderType() != OP_BUY && OrderType() != OP_SELL) return;

   string payload = BuildTradeJson();
   int status = 0;
   string response = "";
   bool ok = SendJson(WebhookURL, WebhookToken, payload, status, response);

   if(ok) {
      Print("Trademind EA: Synced ticket #", ticket, ". Response: ", response);
   } else {
      Print("Trademind EA: Failed syncing ticket #", ticket, ". Error code: ", GetLastError());
   }
}

//+------------------------------------------------------------------+
//| Load currently open order tickets                                |
//+------------------------------------------------------------------+
void BuildOpenTicketSnapshot(int &tickets[]) {
   ArrayResize(tickets, 0);
   int count = OrdersTotal();
   for(int i = 0; i < count; i++) {
      if(!OrderSelect(i, SELECT_BY_POS, MODE_TRADES)) continue;
      if(OrderType() != OP_BUY && OrderType() != OP_SELL) continue;

      int newSize = ArraySize(tickets) + 1;
      ArrayResize(tickets, newSize);
      tickets[newSize - 1] = OrderTicket();
   }
}

//+------------------------------------------------------------------+
//| Check if ticket exists in array                                  |
//+------------------------------------------------------------------+
bool ContainsTicket(int &tickets[], int ticket) {
   for(int i = 0; i < ArraySize(tickets); i++) {
      if(tickets[i] == ticket) return true;
   }
   return false;
}

//+------------------------------------------------------------------+
//| OnInit: test connectivity and initialize snapshot                |
//+------------------------------------------------------------------+
int OnInit() {
   int now = TimeCurrent();
   string pingJson = "{\"ticket\":0,\"symbol\":\"PING\",\"type\":\"buy\",\"lots\":0,\"open_price\":0,\"close_price\":0,"
                     "\"open_time\":\"" + ToIso(now) + "\",\"close_time\":\"" + ToIso(now) + "\","
                     "\"commission\":0,\"swap\":0,\"profit\":0,\"comment\":\"trademind-ea-ping\"}";

   int status = 0;
   string response = "";
   bool ok = SendJson(WebhookURL, WebhookToken, pingJson, status, response);

   if(!ok) {
      Alert("Trademind EA: Connection test failed. Check URL/token and WebRequest permissions.");
      return(INIT_FAILED);
   }

   Alert("Trademind Connected Successfully");
   BuildOpenTicketSnapshot(g_openTickets);
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| OnTick: detect newly closed orders and sync them                 |
//+------------------------------------------------------------------+
void OnTick() {
   int currentTickets[];
   BuildOpenTicketSnapshot(currentTickets);

   // If a ticket existed before but no longer exists now, it likely closed.
   for(int i = 0; i < ArraySize(g_openTickets); i++) {
      int oldTicket = g_openTickets[i];
      if(!ContainsTicket(currentTickets, oldTicket)) {
         SendClosedTrade(oldTicket);
      }
   }

   ArrayResize(g_openTickets, ArraySize(currentTickets));
   for(int j = 0; j < ArraySize(currentTickets); j++) {
      g_openTickets[j] = currentTickets[j];
   }
}
