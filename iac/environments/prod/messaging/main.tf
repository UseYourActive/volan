terraform {
  required_version = "~> 1.17"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }
  backend "s3" {
    bucket       = "volan-prod-terraform-state"
    key          = "messaging.tfstate"
    region       = "eu-central-1"
    use_lockfile = true # two runs at once cannot break the state
  }
}

provider "aws" {
  region = "eu-central-1"
  default_tags {
    tags = { project = "volan", environment = "prod", module = "messaging" }
  }
}

module "messaging" {
  source = "../../../modules/messaging"
}

# In the same state, because every right names a topic or queue from above.
module "access" {
  source      = "../../../modules/access"
  environment = "prod"
  topics      = module.messaging.topics
  queues      = module.messaging.queues
}

# These go into settings.env of the services.
output "topics" {
  value = module.messaging.topics
}

output "queues" {
  value = { for name, queue in module.messaging.queues : name => queue.url }
}

output "roles" {
  value = module.access.roles
}
