FROM node:20-alpine

WORKDIR /app

# Copy package config first to leverage Docker cache
COPY package*.json ./
RUN npm install

# Copy application files
COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
