class AppException(Exception):
    def __init__(
        self, msg: str, code: str, status_code: int, headers: dict[str, str] | None = None
    ) -> None:
        self.message = msg
        self.code = code
        self.status_code = status_code
        self.headers = headers
        
        super().__init__(msg)
        
        