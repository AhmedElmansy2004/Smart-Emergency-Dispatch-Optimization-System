import aiohttp


class OperatorClient:
    # calls the apis for one operator

    def __init__(self, session: aiohttp.ClientSession, base_url: str):
        self.session = session
        self.base_url = base_url           
        self.token = None

    def _headers(self):
        return {"Authorization": f"Bearer {self.token}"}

    # POST /api/auth/signup
    async def signup(self, name, email, password):
        body = {"name": name, "email": email, "password": password, "role": "OPERATOR"}
        async with self.session.post(f"{self.base_url}/api/auth/signup", json=body) as resp:
            resp.raise_for_status()
            data = await resp.json()
            self.token = data["token"]
            return data

    # POST /api/auth/login
    async def login(self, email, password):
        body = {"email": email, "password": password}
        async with self.session.post(f"{self.base_url}/api/auth/login", json=body) as resp:
            resp.raise_for_status()
            data = await resp.json()
            self.token = data["token"]
            return data

    # PUT /api/operators/me/duty
    async def go_on_duty(self, lat, lng):
        body = {"onDuty": True, "latitude": lat, "longitude": lng}
        async with self.session.put(f"{self.base_url}/api/operators/me/duty",
                                    json=body, headers=self._headers()) as resp:
            resp.raise_for_status()
            return await resp.json()

    # PUT /api/operators/me/duty
    async def go_off_duty(self):
        body = {"onDuty": False}
        async with self.session.put(f"{self.base_url}/api/operators/me/duty",
                                    json=body, headers=self._headers()) as resp:
            resp.raise_for_status()
            return await resp.json()

    # PUT /api/operators/me/location
    async def send_location(self, lat, lng):
        body = {"latitude": lat, "longitude": lng}
        async with self.session.put(f"{self.base_url}/api/operators/me/location",
                                    json=body, headers=self._headers()) as resp:
            resp.raise_for_status()
            return await resp.json()

    # GET /api/operators/me
    async def get_me(self):
        async with self.session.get(f"{self.base_url}/api/operators/me",
                                    headers=self._headers()) as resp:
            resp.raise_for_status()
            return await resp.json()

    # GET /api/operators/me/assignment  
    async def get_assignment(self):
        async with self.session.get(f"{self.base_url}/api/operators/me/assignment",
                                    headers=self._headers()) as resp:
            resp.raise_for_status()
            if resp.status == 204:
                return None
            return await resp.json()

    # POST /api/incidents/{id}/arrive
    async def arrive(self, incident_id):
        async with self.session.post(f"{self.base_url}/api/incidents/{incident_id}/arrive",
                                     headers=self._headers()) as resp:
            resp.raise_for_status()
            return await resp.json()

    # POST /api/incidents/{id}/resolve
    # send an empty json body, or the server answers 415
    async def resolve(self, incident_id):
        async with self.session.post(f"{self.base_url}/api/incidents/{incident_id}/resolve",
                                     json={}, headers=self._headers()) as resp:
            resp.raise_for_status()
            return await resp.json()

    # WebSocket /ws  
    async def connect_websocket(self):
        ws_url = self.base_url.replace("http", "ws", 1) + "/ws"
        return await self.session.ws_connect(ws_url, params={"token": self.token})
    
    # can not send a header in the websocket
