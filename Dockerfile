FROM node:20.18

WORKDIR /app
RUN apt-get update && apt-get install -y \
    chromium \
    libglib2.0-0 \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libdrm2 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpangocairo-1.0-0 \
    libpango-1.0-0 \
    libcairo2 \
    libx11-6 \
    libxext6 \
    libxfixes3 \
    libxrender1 \
    libxcb1 \
    libexpat1 \
    libfontconfig1 \
    libfreetype6 \
    ca-certificates \
    fonts-liberation \
  && rm -rf /var/lib/apt/lists/*

ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

COPY . .
RUN npm install

EXPOSE 3005
ENTRYPOINT ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3005"]
