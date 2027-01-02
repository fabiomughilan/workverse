FROM heroiclabs/nakama:3.22.0

COPY data/modules /nakama/data/modules

ENTRYPOINT ["/bin/sh", "-ec"]
CMD ["DB=$(echo \"$DATABASE_URL\" | sed 's#^postgres://##'); /nakama/nakama migrate up --database.address \"$DB\" && exec /nakama/nakama --name workverse --database.address \"$DB\" --socket.server_key \"$NAKAMA_SERVER_KEY\" --session.encryption_key \"$NAKAMA_SESSION_KEY\" --session.refresh_encryption_key \"$NAKAMA_REFRESH_KEY\" --runtime.http_key \"$NAKAMA_HTTP_KEY\" --console.username \"$NAKAMA_CONSOLE_USER\" --console.password \"$NAKAMA_CONSOLE_PASSWORD\" --console.signing_key \"$NAKAMA_SIGNING_KEY\" --runtime.env \"PUSH_URL=$PUSH_URL\" --runtime.env \"PUSH_SECRET=$PUSH_SECRET\" --logger.level INFO"]
