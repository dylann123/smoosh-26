const int trigPin = 9;
const int echoPin = 10;
const int ledPin = 4;
char command[8];
byte commandLength = 0;
bool blinking = false;
bool scooterDetected = false;
unsigned long blinkStartedAt = 0;
unsigned long lastReadingAt = 0;

bool detectsScooter() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);
  float distanceCm = duration * 0.0343f / 2.0f;
  return duration > 0 && distanceCm < 10.0f;
}

void flashScan() {
  blinkStartedAt = millis();
  blinking = true;
  digitalWrite(ledPin, HIGH);
}

void updateLed() {
  unsigned long elapsed = millis() - blinkStartedAt;
  if (blinking && elapsed >= 5000) blinking = false;

  if (blinking) {
    digitalWrite(ledPin, (elapsed / 250) % 2 == 0 ? HIGH : LOW);
  } else {
    digitalWrite(ledPin, scooterDetected ? HIGH : LOW);
  }
}

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(ledPin, OUTPUT);
  digitalWrite(trigPin, LOW);
  digitalWrite(ledPin, LOW);
  Serial.begin(9600);
}

void loop() {
  while (Serial.available()) {
    char incoming = Serial.read();
    if (incoming == '\n') {
      command[commandLength] = '\0';
      if (strcmp(command, "SCAN") == 0) {
        scooterDetected = detectsScooter();
        lastReadingAt = millis();
        if (scooterDetected) flashScan();
        Serial.println(scooterDetected ? "true" : "false");
      }
      commandLength = 0;
    } else if (incoming != '\r' && commandLength < sizeof(command) - 1) {
      command[commandLength++] = incoming;
    }
  }

  if (millis() - lastReadingAt >= 60) {
    scooterDetected = detectsScooter();
    lastReadingAt = millis();
  }
  updateLed();
}
