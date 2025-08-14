"""
Logging configuration using structlog for the Spelling Bee backend
"""
import structlog
import logging
import sys
from pathlib import Path
from typing import Dict, Any
import os
from datetime import datetime

# Create logs directory if it doesn't exist
LOGS_DIR = Path(__file__).parent.parent.parent / "logs"
LOGS_DIR.mkdir(exist_ok=True)

def configure_logging(
    log_level: str = "INFO",
    log_format: str = "json",
    enable_console: bool = True,
    enable_file: bool = True
) -> None:
    """
    Configure structured logging using structlog
    
    Args:
        log_level: Logging level (DEBUG, INFO, WARNING, ERROR, CRITICAL)
        log_format: Output format ('json' or 'console')
        enable_console: Whether to log to console
        enable_file: Whether to log to file
    """
    # Clear any existing handlers
    logging.root.handlers = []
    
    # Configure structlog processors
    processors = [
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        structlog.processors.UnicodeDecoder(),
    ]
    
    if log_format == "console" and enable_console:
        # Pretty console output for development
        processors.append(
            structlog.dev.ConsoleRenderer(
                colors=True,
                exception_formatter=structlog.dev.rich_traceback
            )
        )
    else:
        # JSON output for production
        processors.append(structlog.processors.JSONRenderer())
    
    # Configure structlog
    structlog.configure(
        processors=processors,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )
    
    # Configure standard library logging
    formatter_class = logging.Formatter
    if log_format == "json":
        from pythonjsonlogger import jsonlogger
        formatter_class = jsonlogger.JsonFormatter
        
    formatter = formatter_class(
        fmt="%(asctime)s %(name)s %(levelname)s %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    ) if log_format != "json" else formatter_class()
    
    # Set up handlers
    handlers = []
    
    if enable_console:
        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setFormatter(formatter)
        handlers.append(console_handler)
    
    if enable_file:
        # Create log file with date
        log_file = LOGS_DIR / f"spelling_bee_{datetime.now().strftime('%Y%m%d')}.log"
        file_handler = logging.FileHandler(log_file)
        file_handler.setFormatter(formatter)
        handlers.append(file_handler)
        
        # Error log file
        error_log_file = LOGS_DIR / f"spelling_bee_errors_{datetime.now().strftime('%Y%m%d')}.log"
        error_handler = logging.FileHandler(error_log_file)
        error_handler.setLevel(logging.ERROR)
        error_handler.setFormatter(formatter)
        handlers.append(error_handler)
    
    # Configure root logger
    logging.basicConfig(
        level=getattr(logging, log_level.upper()),
        handlers=handlers
    )
    
    # Suppress noisy loggers
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)


def get_logger(name: str) -> structlog.BoundLogger:
    """
    Get a structured logger instance
    
    Args:
        name: Logger name (usually __name__)
        
    Returns:
        Configured structlog logger
    """
    return structlog.get_logger(name)


def log_request_context(
    request_id: str,
    method: str,
    path: str,
    client_ip: str = None,
    user_agent: str = None
) -> Dict[str, Any]:
    """
    Create request context for logging
    
    Args:
        request_id: Unique request identifier
        method: HTTP method
        path: Request path
        client_ip: Client IP address
        user_agent: User agent string
        
    Returns:
        Dictionary with request context
    """
    context = {
        "request_id": request_id,
        "method": method,
        "path": path,
        "timestamp": datetime.utcnow().isoformat(),
    }
    
    if client_ip:
        context["client_ip"] = client_ip
    if user_agent:
        context["user_agent"] = user_agent
        
    return context


def log_response_context(
    status_code: int,
    response_time: float,
    content_length: int = None
) -> Dict[str, Any]:
    """
    Create response context for logging
    
    Args:
        status_code: HTTP status code
        response_time: Response time in seconds
        content_length: Response content length
        
    Returns:
        Dictionary with response context
    """
    context = {
        "status_code": status_code,
        "response_time": response_time,
        "timestamp": datetime.utcnow().isoformat(),
    }
    
    if content_length:
        context["content_length"] = content_length
        
    return context


def get_log_config() -> Dict[str, Any]:
    """
    Get logging configuration based on environment
    
    Returns:
        Dictionary with logging configuration
    """
    env = os.getenv("ENVIRONMENT", "development")
    
    if env.lower() in ["production", "prod"]:
        return {
            "log_level": "INFO",
            "log_format": "json",
            "enable_console": True,
            "enable_file": True,
        }
    else:
        return {
            "log_level": "DEBUG",
            "log_format": "console",
            "enable_console": True,
            "enable_file": True,
        }
