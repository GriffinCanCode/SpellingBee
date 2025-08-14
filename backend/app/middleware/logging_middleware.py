"""
Logging middleware for FastAPI with structured logging
"""
import time
import uuid
from typing import Callable
from fastapi import Request, Response
from fastapi.responses import StreamingResponse
import structlog

logger = structlog.get_logger(__name__)


class LoggingMiddleware:
    """
    Middleware for logging HTTP requests and responses with structured data
    """
    
    def __init__(self, app: Callable):
        self.app = app
    
    async def __call__(self, scope, receive, send):
        """
        ASGI middleware implementation
        """
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        
        # Generate unique request ID
        request_id = str(uuid.uuid4())
        
        # Extract request information
        request = Request(scope, receive)
        method = request.method
        path = str(request.url)
        client_ip = self._get_client_ip(request)
        user_agent = request.headers.get("user-agent", "")
        
        # Start timing
        start_time = time.time()
        
        # Log request start
        logger.info(
            "Request started",
            request_id=request_id,
            method=method,
            path=path,
            client_ip=client_ip,
            user_agent=user_agent,
            headers=dict(request.headers) if logger.isEnabledFor(10) else None  # DEBUG level
        )
        
        # Process request and capture response info
        response_body = b""
        status_code = 200
        
        async def send_wrapper(message):
            nonlocal response_body, status_code
            
            if message["type"] == "http.response.start":
                status_code = message["status"]
            elif message["type"] == "http.response.body":
                response_body += message.get("body", b"")
            
            await send(message)
        
        try:
            await self.app(scope, receive, send_wrapper)
            
            # Calculate response time
            response_time = time.time() - start_time
            
            # Log successful response
            logger.info(
                "Request completed",
                request_id=request_id,
                method=method,
                path=path,
                status_code=status_code,
                response_time=round(response_time, 4),
                response_size=len(response_body),
                client_ip=client_ip
            )
            
        except Exception as e:
            # Calculate response time for failed requests
            response_time = time.time() - start_time
            
            # Log error response
            logger.error(
                "Request failed",
                request_id=request_id,
                method=method,
                path=path,
                error=str(e),
                error_type=type(e).__name__,
                response_time=round(response_time, 4),
                client_ip=client_ip,
                exc_info=True
            )
            
            # Re-raise the exception
            raise
    
    def _get_client_ip(self, request: Request) -> str:
        """
        Extract client IP address from request headers
        
        Args:
            request: FastAPI request object
            
        Returns:
            Client IP address
        """
        # Check for forwarded headers (when behind proxy/load balancer)
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            # Take the first IP if there are multiple
            return forwarded_for.split(",")[0].strip()
        
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip
        
        # Fall back to direct connection IP
        if hasattr(request.client, "host"):
            return request.client.host
        
        return "unknown"


async def add_request_id_middleware(request: Request, call_next):
    """
    Simple middleware to add request ID to request state
    
    Args:
        request: FastAPI request object
        call_next: Next middleware/endpoint in chain
        
    Returns:
        Response from next handler
    """
    request_id = str(uuid.uuid4())
    request.state.request_id = request_id
    
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    
    return response
